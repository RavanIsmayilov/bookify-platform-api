import { createHash, randomUUID } from 'crypto';

import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService, JwtSignOptions } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import { DateTime } from 'luxon';

import { AppConfig } from '../../config/configuration';
import { AUDIT_ACTIONS } from '../../common/constants';
import {
  AppException,
  ConflictAppException,
  NotFoundAppException,
} from '../../common/errors/app.exception';
import { ErrorCode } from '../../common/errors/error-codes.enum';
import { isValidIanaTimezone } from '../../common/utils/timezone.util';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditLogService } from '../audit-logs/audit-log.service';

import { LoginDto } from './dto/login.dto';
import { RegisterOrganizationDto } from './dto/register-organization.dto';
import { PasswordService } from './password.service';

interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly passwordService: PasswordService,
    private readonly configService: ConfigService<AppConfig, true>,
    private readonly auditLogService: AuditLogService,
  ) {}

  async registerOrganization(dto: RegisterOrganizationDto) {
    if (!isValidIanaTimezone(dto.timezone)) {
      throw new AppException(
        ErrorCode.VALIDATION_FAILED,
        `"${dto.timezone}" is not a valid IANA timezone`,
      );
    }

    const existingSlug = await this.prisma.organization.findUnique({ where: { slug: dto.slug } });
    if (existingSlug) {
      throw new ConflictAppException(
        'An organization with this slug already exists',
        ErrorCode.DUPLICATE_RESOURCE,
      );
    }

    const passwordHash = await this.passwordService.hash(dto.ownerPassword);

    const { organization, owner } = await this.prisma.$transaction(async (tx) => {
      const createdOrganization = await tx.organization.create({
        data: {
          name: dto.organizationName,
          slug: dto.slug,
          timezone: dto.timezone,
          currency: dto.currency.toUpperCase(),
          bookingPolicy: {},
        },
      });

      const createdOwner = await tx.user.create({
        data: {
          organizationId: createdOrganization.id,
          firstName: dto.ownerFirstName,
          lastName: dto.ownerLastName,
          email: dto.ownerEmail.toLowerCase(),
          passwordHash,
          role: Role.OWNER,
        },
      });

      return { organization: createdOrganization, owner: createdOwner };
    });

    await this.auditLogService.record({
      organizationId: organization.id,
      actorId: owner.id,
      action: AUDIT_ACTIONS.USER_CREATED,
      entityType: 'User',
      entityId: owner.id,
      newValues: { email: owner.email, role: owner.role },
    });

    const tokens = await this.issueTokenPair(
      owner.id,
      owner.organizationId,
      owner.email,
      owner.role,
    );
    return { organization, user: this.toPublicUser(owner), tokens };
  }

  async login(dto: LoginDto, context: { ipAddress?: string; userAgent?: string }) {
    const user = await this.prisma.user.findFirst({
      where: { email: dto.email.toLowerCase() },
      include: { organization: true },
    });

    if (!user || !(await this.passwordService.compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (!user.isActive) {
      throw new UnauthorizedException('This user account has been deactivated');
    }

    if (!user.organization.isActive) {
      throw new UnauthorizedException('This organization has been deactivated');
    }

    const tokens = await this.issueTokenPair(
      user.id,
      user.organizationId,
      user.email,
      user.role,
      context,
    );

    return { user: this.toPublicUser(user), tokens };
  }

  async refresh(
    rawRefreshToken: string,
    context: { ipAddress?: string; userAgent?: string },
  ): Promise<TokenPair> {
    const jwtConfig = this.configService.get('jwt', { infer: true });

    let decoded: { sub: string; tokenId: string; familyId: string };
    try {
      decoded = await this.jwtService.verifyAsync(rawRefreshToken, {
        secret: jwtConfig.refreshSecret,
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const storedToken = await this.prisma.refreshToken.findUnique({
      where: { id: decoded.tokenId },
    });

    if (!storedToken || storedToken.familyId !== decoded.familyId) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    if (storedToken.tokenHash !== this.hashToken(rawRefreshToken)) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    if (storedToken.isRevoked) {
      // Reuse of an already-rotated (revoked) token indicates the token was
      // stolen. Revoke the entire family immediately to cut off the attacker
      // as well as the legitimate client sharing that compromised lineage.
      await this.prisma.refreshToken.updateMany({
        where: { familyId: storedToken.familyId, isRevoked: false },
        data: { isRevoked: true, revokedAt: new Date() },
      });
      throw new AppException(
        ErrorCode.REFRESH_TOKEN_REUSED,
        'Refresh token reuse detected; all sessions for this token family have been revoked',
        401,
      );
    }

    if (storedToken.expiresAt < new Date()) {
      throw new UnauthorizedException('Refresh token has expired');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: storedToken.userId },
      include: { organization: true },
    });

    if (!user || !user.isActive || !user.organization.isActive) {
      throw new UnauthorizedException('User or organization is no longer active');
    }

    const tokens = await this.issueTokenPair(
      user.id,
      user.organizationId,
      user.email,
      user.role,
      context,
      storedToken.familyId,
    );

    await this.prisma.refreshToken.update({
      where: { id: storedToken.id },
      data: { isRevoked: true, revokedAt: new Date() },
    });

    return tokens;
  }

  async logout(userId: string, rawRefreshToken?: string): Promise<void> {
    if (!rawRefreshToken) {
      await this.prisma.refreshToken.updateMany({
        where: { userId, isRevoked: false },
        data: { isRevoked: true, revokedAt: new Date() },
      });
      return;
    }

    const tokenHash = this.hashToken(rawRefreshToken);
    await this.prisma.refreshToken.updateMany({
      where: { userId, tokenHash, isRevoked: false },
      data: { isRevoked: true, revokedAt: new Date() },
    });
  }

  async getCurrentUser(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundAppException('User', userId);
    }
    return this.toPublicUser(user);
  }

  private async issueTokenPair(
    userId: string,
    organizationId: string,
    email: string,
    role: Role,
    context: { ipAddress?: string; userAgent?: string } = {},
    existingFamilyId?: string,
  ): Promise<TokenPair> {
    const jwtConfig = this.configService.get('jwt', { infer: true });
    const familyId = existingFamilyId ?? randomUUID();
    const tokenId = randomUUID();

    const accessToken = await this.jwtService.signAsync(
      { sub: userId, organizationId, email, role },
      {
        secret: jwtConfig.accessSecret,
        expiresIn: jwtConfig.accessTtl as JwtSignOptions['expiresIn'],
      },
    );

    const refreshToken = await this.jwtService.signAsync(
      { sub: userId, tokenId, familyId },
      {
        secret: jwtConfig.refreshSecret,
        expiresIn: jwtConfig.refreshTtl as JwtSignOptions['expiresIn'],
      },
    );

    const expiresAt = DateTime.now()
      .plus(this.parseDurationToMillis(jwtConfig.refreshTtl))
      .toJSDate();

    await this.prisma.refreshToken.create({
      data: {
        id: tokenId,
        userId,
        familyId,
        tokenHash: this.hashToken(refreshToken),
        expiresAt,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
      },
    });

    return {
      accessToken,
      refreshToken,
      expiresIn: this.ttlToSeconds(jwtConfig.accessTtl),
    };
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private ttlToSeconds(ttl: string): number {
    const match = /^(\d+)([smhd])$/.exec(ttl);
    if (!match) return 900;
    const [, value, unit] = match;
    const multipliers: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400 };
    return parseInt(value, 10) * multipliers[unit];
  }

  private parseDurationToMillis(ttl: string): { seconds: number } {
    return { seconds: this.ttlToSeconds(ttl) };
  }

  private toPublicUser(user: {
    id: string;
    organizationId: string;
    email: string;
    firstName: string;
    lastName: string;
    role: Role;
  }) {
    return {
      id: user.id,
      organizationId: user.organizationId,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
    };
  }
}
