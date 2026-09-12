import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { PrismaService } from '../../infrastructure/database/prisma.service';

export interface RecordAuditLogInput {
  organizationId: string;
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  previousValues?: Record<string, unknown> | null;
  newValues?: Record<string, unknown> | null;
  requestId?: string | null;
}

/**
 * Audit logs are append-only: no update or delete method is exposed anywhere
 * in the application, so the only way they can change is direct database
 * administration outside the public API.
 */
@Injectable()
export class AuditLogService {
  constructor(private readonly prisma: PrismaService) {}

  async record(input: RecordAuditLogInput): Promise<void> {
    await this.prisma.auditLog.create({
      data: {
        organizationId: input.organizationId,
        actorId: input.actorId ?? null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId,
        previousValues: (input.previousValues ?? undefined) as Prisma.InputJsonValue | undefined,
        newValues: (input.newValues ?? undefined) as Prisma.InputJsonValue | undefined,
        requestId: input.requestId ?? null,
      },
    });
  }
}
