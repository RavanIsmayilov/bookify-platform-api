import { Injectable } from '@nestjs/common';
import { BookingStatus, HoldStatus, PaymentStatus, Prisma } from '@prisma/client';

import { PrismaService } from '../../infrastructure/database/prisma.service';

import { DateRangeQueryDto } from './dto/date-range-query.dto';

interface TrendRow {
  bucket: Date;
  bookingCount: bigint;
}

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async bookingsByStatus(organizationId: string, range: DateRangeQueryDto) {
    const rows = await this.prisma.booking.groupBy({
      by: ['status'],
      where: { organizationId, createdAt: { gte: range.resolvedFrom(), lte: range.resolvedTo() } },
      _count: { _all: true },
    });
    return rows.map((row) => ({ status: row.status, count: row._count._all }));
  }

  async bookingsByBranch(organizationId: string, range: DateRangeQueryDto) {
    const rows = await this.prisma.booking.groupBy({
      by: ['branchId'],
      where: { organizationId, createdAt: { gte: range.resolvedFrom(), lte: range.resolvedTo() } },
      _count: { _all: true },
    });
    const branches = await this.prisma.branch.findMany({
      where: { id: { in: rows.map((r) => r.branchId) } },
      select: { id: true, name: true },
    });
    const nameById = new Map(branches.map((b) => [b.id, b.name]));
    return rows.map((row) => ({
      branchId: row.branchId,
      branchName: nameById.get(row.branchId),
      count: row._count._all,
    }));
  }

  async bookingsByStaff(organizationId: string, range: DateRangeQueryDto) {
    const rows = await this.prisma.booking.groupBy({
      by: ['staffId'],
      where: { organizationId, createdAt: { gte: range.resolvedFrom(), lte: range.resolvedTo() } },
      _count: { _all: true },
    });
    const staff = await this.prisma.staffProfile.findMany({
      where: { id: { in: rows.map((r) => r.staffId) } },
      select: { id: true, displayName: true },
    });
    const nameById = new Map(staff.map((s) => [s.id, s.displayName]));
    return rows.map((row) => ({
      staffId: row.staffId,
      staffName: nameById.get(row.staffId),
      count: row._count._all,
    }));
  }

  async bookingsByService(organizationId: string, range: DateRangeQueryDto) {
    const rows = await this.prisma.booking.groupBy({
      by: ['serviceId'],
      where: { organizationId, createdAt: { gte: range.resolvedFrom(), lte: range.resolvedTo() } },
      _count: { _all: true },
      orderBy: { _count: { serviceId: 'desc' } },
    });
    const services = await this.prisma.service.findMany({
      where: { id: { in: rows.map((r) => r.serviceId) } },
      select: { id: true, name: true },
    });
    const nameById = new Map(services.map((s) => [s.id, s.name]));
    return rows.map((row) => ({
      serviceId: row.serviceId,
      serviceName: nameById.get(row.serviceId),
      count: row._count._all,
    }));
  }

  /** Alias of bookingsByService, ordered by popularity — kept as a distinct read model for the dashboard. */
  async servicePopularity(organizationId: string, range: DateRangeQueryDto) {
    return this.bookingsByService(organizationId, range);
  }

  async trends(
    organizationId: string,
    range: DateRangeQueryDto,
    granularity: 'day' | 'week' | 'month',
    timezone: string,
  ) {
    const rows = await this.prisma.$queryRaw<TrendRow[]>(Prisma.sql`
      SELECT date_trunc(${granularity}, "startAt" AT TIME ZONE 'UTC' AT TIME ZONE ${timezone}) AS bucket,
             COUNT(*)::bigint AS "bookingCount"
      FROM "bookings"
      WHERE "organizationId" = ${organizationId}
        AND "startAt" BETWEEN ${range.resolvedFrom()} AND ${range.resolvedTo()}
      GROUP BY bucket
      ORDER BY bucket ASC
    `);

    return rows.map((row) => ({ bucket: row.bucket, count: Number(row.bookingCount) }));
  }

  async cancellationRate(organizationId: string, range: DateRangeQueryDto) {
    const where = {
      organizationId,
      createdAt: { gte: range.resolvedFrom(), lte: range.resolvedTo() },
    };
    const [total, cancelled] = await Promise.all([
      this.prisma.booking.count({ where }),
      this.prisma.booking.count({ where: { ...where, status: BookingStatus.CANCELLED } }),
    ]);
    return { total, cancelled, rate: total > 0 ? cancelled / total : 0 };
  }

  async noShowRate(organizationId: string, range: DateRangeQueryDto) {
    const where = {
      organizationId,
      createdAt: { gte: range.resolvedFrom(), lte: range.resolvedTo() },
    };
    const [total, noShow] = await Promise.all([
      this.prisma.booking.count({ where }),
      this.prisma.booking.count({ where: { ...where, status: BookingStatus.NO_SHOW } }),
    ]);
    return { total, noShow, rate: total > 0 ? noShow / total : 0 };
  }

  async staffUtilization(organizationId: string, range: DateRangeQueryDto) {
    const rows = await this.prisma.booking.groupBy({
      by: ['staffId'],
      where: {
        organizationId,
        status: {
          in: [
            BookingStatus.COMPLETED,
            BookingStatus.CONFIRMED,
            BookingStatus.CHECKED_IN,
            BookingStatus.IN_PROGRESS,
          ],
        },
        startAt: { gte: range.resolvedFrom(), lte: range.resolvedTo() },
      },
      _sum: { price: true },
      _count: { _all: true },
    });

    const staff = await this.prisma.staffProfile.findMany({
      where: { id: { in: rows.map((r) => r.staffId) } },
      select: { id: true, displayName: true },
    });
    const nameById = new Map(staff.map((s) => [s.id, s.displayName]));

    return rows.map((row) => ({
      staffId: row.staffId,
      staffName: nameById.get(row.staffId),
      bookingCount: row._count._all,
      revenue: row._sum.price ?? 0,
    }));
  }

  async busiestHours(organizationId: string, range: DateRangeQueryDto, timezone: string) {
    const rows = await this.prisma.$queryRaw<
      { hourOfDay: number; bookingCount: bigint }[]
    >(Prisma.sql`
      SELECT EXTRACT(HOUR FROM "startAt" AT TIME ZONE 'UTC' AT TIME ZONE ${timezone})::int AS "hourOfDay",
             COUNT(*)::bigint AS "bookingCount"
      FROM "bookings"
      WHERE "organizationId" = ${organizationId}
        AND "startAt" BETWEEN ${range.resolvedFrom()} AND ${range.resolvedTo()}
      GROUP BY "hourOfDay"
      ORDER BY "bookingCount" DESC
    `);
    return rows.map((row) => ({ hourOfDay: row.hourOfDay, count: Number(row.bookingCount) }));
  }

  async revenue(organizationId: string, range: DateRangeQueryDto) {
    const aggregate = await this.prisma.payment.aggregate({
      where: {
        organizationId,
        status: PaymentStatus.PAID,
        capturedAt: { gte: range.resolvedFrom(), lte: range.resolvedTo() },
      },
      _sum: { amount: true, refundedAmount: true },
      _count: { _all: true },
    });
    return {
      grossRevenue: aggregate._sum.amount ?? 0,
      refunded: aggregate._sum.refundedAmount ?? 0,
      paymentCount: aggregate._count._all,
    };
  }

  async paymentStatusSummary(organizationId: string, range: DateRangeQueryDto) {
    const rows = await this.prisma.payment.groupBy({
      by: ['status'],
      where: { organizationId, createdAt: { gte: range.resolvedFrom(), lte: range.resolvedTo() } },
      _count: { _all: true },
      _sum: { amount: true },
    });
    return rows.map((row) => ({
      status: row.status,
      count: row._count._all,
      totalAmount: row._sum.amount ?? 0,
    }));
  }

  async upcomingBookings(organizationId: string, page: number, pageSize: number) {
    const where: Prisma.BookingWhereInput = {
      organizationId,
      startAt: { gte: new Date() },
      status: { in: [BookingStatus.PENDING, BookingStatus.CONFIRMED] },
    };
    const [items, totalItems] = await this.prisma.$transaction([
      this.prisma.booking.findMany({
        where,
        orderBy: { startAt: 'asc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          bookingNumber: true,
          startAt: true,
          status: true,
          service: { select: { name: true } },
          staff: { select: { displayName: true } },
          branch: { select: { name: true } },
        },
      }),
      this.prisma.booking.count({ where }),
    ]);
    return { items, totalItems };
  }

  async expiringHolds(organizationId: string, page: number, pageSize: number) {
    const where: Prisma.BookingHoldWhereInput = {
      organizationId,
      status: HoldStatus.ACTIVE,
      expiresAt: { gte: new Date() },
    };
    const [items, totalItems] = await this.prisma.$transaction([
      this.prisma.bookingHold.findMany({
        where,
        orderBy: { expiresAt: 'asc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          token: true,
          staffId: true,
          branchId: true,
          serviceId: true,
          startAt: true,
          blockedUntil: true,
          expiresAt: true,
        },
      }),
      this.prisma.bookingHold.count({ where }),
    ]);
    return { items, totalItems };
  }

  async exportBookingsCsv(organizationId: string, range: DateRangeQueryDto): Promise<string> {
    const bookings = await this.prisma.booking.findMany({
      where: { organizationId, createdAt: { gte: range.resolvedFrom(), lte: range.resolvedTo() } },
      orderBy: { startAt: 'asc' },
      select: {
        bookingNumber: true,
        startAt: true,
        status: true,
        price: true,
        currency: true,
        service: { select: { name: true } },
        staff: { select: { displayName: true } },
        branch: { select: { name: true } },
      },
    });

    const header = 'bookingNumber,startAt,status,service,staff,branch,price,currency';
    const rows = bookings.map((b) =>
      [
        b.bookingNumber,
        b.startAt.toISOString(),
        b.status,
        b.service.name,
        b.staff.displayName,
        b.branch.name,
        b.price.toString(),
        b.currency,
      ]
        .map((value) => `"${String(value).replace(/"/g, '""')}"`)
        .join(','),
    );

    return [header, ...rows].join('\n');
  }
}
