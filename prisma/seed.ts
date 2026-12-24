import { randomUUID } from 'crypto';

import {
  BookingSource,
  BookingStatus,
  DayOfWeek,
  HoldStatus,
  NotificationChannel,
  NotificationStatus,
  NotificationType,
  PaymentProvider,
  PaymentStatus,
  PrismaClient,
  Role,
  ScheduleExceptionType,
} from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { DateTime } from 'luxon';

const prisma = new PrismaClient();

const PASSWORD = 'Passw0rd!2026';

async function hash(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

function bookingNumber(): string {
  return `BK-${randomUUID().slice(0, 8).toUpperCase()}`;
}

async function seedOrganization(input: {
  name: string;
  slug: string;
  timezone: string;
  currency: string;
}) {
  console.log(`\nSeeding organization: ${input.name}`);

  const organization = await prisma.organization.create({
    data: {
      name: input.name,
      slug: input.slug,
      timezone: input.timezone,
      currency: input.currency,
      bookingPolicy: { cancellationDeadlineHours: 24 },
    },
  });

  const passwordHash = await hash(PASSWORD);

  const owner = await prisma.user.create({
    data: {
      organizationId: organization.id,
      firstName: 'Olivia',
      lastName: 'Owner',
      email: `owner@${input.slug}.test`,
      passwordHash,
      role: Role.OWNER,
    },
  });

  const admin = await prisma.user.create({
    data: {
      organizationId: organization.id,
      firstName: 'Adam',
      lastName: 'Admin',
      email: `admin@${input.slug}.test`,
      passwordHash,
      role: Role.ADMIN,
    },
  });

  const manager = await prisma.user.create({
    data: {
      organizationId: organization.id,
      firstName: 'Mia',
      lastName: 'Manager',
      email: `manager@${input.slug}.test`,
      passwordHash,
      role: Role.MANAGER,
    },
  });

  const staffUserOne = await prisma.user.create({
    data: {
      organizationId: organization.id,
      firstName: 'Sam',
      lastName: 'Stylist',
      email: `staff1@${input.slug}.test`,
      passwordHash,
      role: Role.STAFF,
    },
  });

  const staffUserTwo = await prisma.user.create({
    data: {
      organizationId: organization.id,
      firstName: 'Taylor',
      lastName: 'Technician',
      email: `staff2@${input.slug}.test`,
      passwordHash,
      role: Role.STAFF,
    },
  });

  const mainBranch = await prisma.branch.create({
    data: {
      organizationId: organization.id,
      name: `${input.name} - Main Branch`,
      code: 'MAIN',
      address: '123 Main Street',
      timezone: input.timezone,
      phone: '+10000000000',
    },
  });

  const secondBranch = await prisma.branch.create({
    data: {
      organizationId: organization.id,
      name: `${input.name} - Downtown Branch`,
      code: 'DOWNTOWN',
      address: '456 Downtown Avenue',
      timezone: input.timezone,
      phone: '+10000000001',
    },
  });

  const quickService = await prisma.service.create({
    data: {
      organizationId: organization.id,
      name: 'Quick Consultation',
      description: 'A short 30-minute consultation.',
      durationMinutes: 30,
      bufferBeforeMinutes: 0,
      bufferAfterMinutes: 5,
      price: 25,
      currency: input.currency,
      color: '#22C55E',
      branchAssignments: { create: [{ branchId: mainBranch.id }, { branchId: secondBranch.id }] },
    },
  });

  const standardService = await prisma.service.create({
    data: {
      organizationId: organization.id,
      name: 'Standard Appointment',
      description: 'A standard 60-minute appointment.',
      durationMinutes: 60,
      bufferBeforeMinutes: 5,
      bufferAfterMinutes: 10,
      price: 65,
      currency: input.currency,
      color: '#4F46E5',
      branchAssignments: { create: [{ branchId: mainBranch.id }] },
    },
  });

  const premiumService = await prisma.service.create({
    data: {
      organizationId: organization.id,
      name: 'Premium Package',
      description: 'An extended 90-minute premium session.',
      durationMinutes: 90,
      bufferBeforeMinutes: 10,
      bufferAfterMinutes: 15,
      price: 120,
      currency: input.currency,
      color: '#F59E0B',
      branchAssignments: { create: [{ branchId: mainBranch.id }, { branchId: secondBranch.id }] },
    },
  });

  const staffOne = await prisma.staffProfile.create({
    data: {
      organizationId: organization.id,
      userId: staffUserOne.id,
      displayName: 'Sam Stylist',
      description: 'Specializes in quick consultations and standard appointments.',
      isBookable: true,
      branchAssignments: { create: [{ branchId: mainBranch.id }, { branchId: secondBranch.id }] },
      serviceAssignments: {
        create: [{ serviceId: quickService.id }, { serviceId: standardService.id }],
      },
    },
  });

  const staffTwo = await prisma.staffProfile.create({
    data: {
      organizationId: organization.id,
      userId: staffUserTwo.id,
      displayName: 'Taylor Technician',
      description: 'Specializes in premium sessions.',
      isBookable: true,
      branchAssignments: { create: [{ branchId: mainBranch.id }] },
      serviceAssignments: {
        create: [
          { serviceId: premiumService.id, priceOverride: 135, durationOverrideMinutes: 100 },
          { serviceId: standardService.id },
        ],
      },
    },
  });

  const today = DateTime.now().setZone(input.timezone).startOf('day');
  const effectiveFrom = today.minus({ months: 1 }).toJSDate();

  const weekdays: DayOfWeek[] = [
    DayOfWeek.MONDAY,
    DayOfWeek.TUESDAY,
    DayOfWeek.WEDNESDAY,
    DayOfWeek.THURSDAY,
    DayOfWeek.FRIDAY,
  ];

  for (const day of weekdays) {
    await prisma.weeklySchedule.create({
      data: {
        organizationId: organization.id,
        staffId: staffOne.id,
        branchId: mainBranch.id,
        dayOfWeek: day,
        startLocalTime: '09:00',
        endLocalTime: '13:00',
        effectiveFrom,
      },
    });
    await prisma.weeklySchedule.create({
      data: {
        organizationId: organization.id,
        staffId: staffOne.id,
        branchId: mainBranch.id,
        dayOfWeek: day,
        startLocalTime: '14:00',
        endLocalTime: '18:00',
        effectiveFrom,
      },
    });
    await prisma.weeklySchedule.create({
      data: {
        organizationId: organization.id,
        staffId: staffTwo.id,
        branchId: mainBranch.id,
        dayOfWeek: day,
        startLocalTime: '10:00',
        endLocalTime: '17:00',
        effectiveFrom,
      },
    });
  }

  // A one-off vacation day for staffOne, 5 days from now.
  const vacationDay = today.plus({ days: 5 });
  await prisma.scheduleException.create({
    data: {
      organizationId: organization.id,
      staffId: staffOne.id,
      type: ScheduleExceptionType.VACATION,
      startAt: vacationDay.startOf('day').toUTC().toJSDate(),
      endAt: vacationDay.endOf('day').toUTC().toJSDate(),
      reason: 'Personal vacation day',
    },
  });

  // A branch closure for a public holiday, 10 days from now.
  const holiday = today.plus({ days: 10 });
  await prisma.scheduleException.create({
    data: {
      organizationId: organization.id,
      branchId: mainBranch.id,
      type: ScheduleExceptionType.BRANCH_CLOSURE,
      startAt: holiday.startOf('day').toUTC().toJSDate(),
      endAt: holiday.endOf('day').toUTC().toJSDate(),
      reason: 'Public holiday',
    },
  });

  const customers = await Promise.all(
    [
      {
        firstName: 'Chris',
        lastName: 'Customer',
        email: `chris@${input.slug}-customers.test`,
        phone: '+15550000001',
      },
      {
        firstName: 'Dana',
        lastName: 'Client',
        email: `dana@${input.slug}-customers.test`,
        phone: '+15550000002',
      },
      {
        firstName: 'Erin',
        lastName: 'Patron',
        email: `erin@${input.slug}-customers.test`,
        phone: '+15550000003',
      },
    ].map((c) =>
      prisma.customer.create({
        data: {
          organizationId: organization.id,
          firstName: c.firstName,
          lastName: c.lastName,
          email: c.email,
          normalizedEmail: c.email.toLowerCase(),
          phone: c.phone,
          normalizedPhone: c.phone,
          notes: 'Prefers morning appointments.',
        },
      }),
    ),
  );

  // Completed booking, 3 days in the past, fully paid.
  const pastStart = today.minus({ days: 3, hours: -10 });
  const completedBooking = await prisma.booking.create({
    data: {
      organizationId: organization.id,
      branchId: mainBranch.id,
      customerId: customers[0].id,
      staffId: staffOne.id,
      serviceId: standardService.id,
      bookingNumber: bookingNumber(),
      startAt: pastStart.toUTC().toJSDate(),
      serviceEndAt: pastStart.plus({ minutes: 60 }).toUTC().toJSDate(),
      blockedFrom: pastStart.minus({ minutes: 5 }).toUTC().toJSDate(),
      blockedUntil: pastStart.plus({ minutes: 70 }).toUTC().toJSDate(),
      timezone: input.timezone,
      status: BookingStatus.COMPLETED,
      source: BookingSource.ADMIN,
      price: standardService.price,
      currency: input.currency,
      createdById: admin.id,
      confirmedAt: pastStart.minus({ days: 1 }).toUTC().toJSDate(),
      checkedInAt: pastStart.toUTC().toJSDate(),
      completedAt: pastStart.plus({ minutes: 60 }).toUTC().toJSDate(),
    },
  });

  await prisma.payment.create({
    data: {
      organizationId: organization.id,
      bookingId: completedBooking.id,
      provider: PaymentProvider.FAKE,
      providerReference: `fake_pi_${randomUUID()}`,
      amount: standardService.price,
      currency: input.currency,
      status: PaymentStatus.PAID,
      idempotencyKey: `seed-${completedBooking.id}`,
      authorizedAt: pastStart.minus({ days: 1 }).toUTC().toJSDate(),
      capturedAt: pastStart.minus({ days: 1 }).toUTC().toJSDate(),
    },
  });

  // Upcoming confirmed booking, 2 days in the future.
  const futureConfirmedStart = today.plus({ days: 2, hours: 11 });
  await prisma.booking.create({
    data: {
      organizationId: organization.id,
      branchId: mainBranch.id,
      customerId: customers[1].id,
      staffId: staffOne.id,
      serviceId: quickService.id,
      bookingNumber: bookingNumber(),
      startAt: futureConfirmedStart.toUTC().toJSDate(),
      serviceEndAt: futureConfirmedStart.plus({ minutes: 30 }).toUTC().toJSDate(),
      blockedFrom: futureConfirmedStart.toUTC().toJSDate(),
      blockedUntil: futureConfirmedStart.plus({ minutes: 35 }).toUTC().toJSDate(),
      timezone: input.timezone,
      status: BookingStatus.CONFIRMED,
      source: BookingSource.CUSTOMER,
      price: quickService.price,
      currency: input.currency,
      confirmedAt: new Date(),
    },
  });

  // Upcoming pending booking awaiting payment, 4 days in the future.
  const futurePendingStart = today.plus({ days: 4, hours: 15 });
  await prisma.booking.create({
    data: {
      organizationId: organization.id,
      branchId: mainBranch.id,
      customerId: customers[2].id,
      staffId: staffTwo.id,
      serviceId: premiumService.id,
      bookingNumber: bookingNumber(),
      startAt: futurePendingStart.toUTC().toJSDate(),
      serviceEndAt: futurePendingStart.plus({ minutes: 100 }).toUTC().toJSDate(),
      blockedFrom: futurePendingStart.minus({ minutes: 10 }).toUTC().toJSDate(),
      blockedUntil: futurePendingStart.plus({ minutes: 115 }).toUTC().toJSDate(),
      timezone: input.timezone,
      status: BookingStatus.PENDING,
      source: BookingSource.CUSTOMER,
      price: 135,
      currency: input.currency,
    },
  });

  // Cancelled booking, 1 day in the past.
  const cancelledStart = today.minus({ days: 1, hours: -9 });
  await prisma.booking.create({
    data: {
      organizationId: organization.id,
      branchId: secondBranch.id,
      customerId: customers[0].id,
      staffId: staffOne.id,
      serviceId: quickService.id,
      bookingNumber: bookingNumber(),
      startAt: cancelledStart.toUTC().toJSDate(),
      serviceEndAt: cancelledStart.plus({ minutes: 30 }).toUTC().toJSDate(),
      blockedFrom: cancelledStart.toUTC().toJSDate(),
      blockedUntil: cancelledStart.plus({ minutes: 35 }).toUTC().toJSDate(),
      timezone: input.timezone,
      status: BookingStatus.CANCELLED,
      source: BookingSource.CUSTOMER,
      price: quickService.price,
      currency: input.currency,
      cancelledAt: cancelledStart.minus({ hours: 6 }).toUTC().toJSDate(),
      cancellationReason: 'Customer requested cancellation',
    },
  });

  // An active hold, 1 day in the future.
  const activeHoldStart = today.plus({ days: 1, hours: 16 });
  await prisma.bookingHold.create({
    data: {
      organizationId: organization.id,
      branchId: mainBranch.id,
      staffId: staffTwo.id,
      serviceId: standardService.id,
      customerId: customers[1].id,
      startAt: activeHoldStart.toUTC().toJSDate(),
      blockedFrom: activeHoldStart.toUTC().toJSDate(),
      blockedUntil: activeHoldStart.plus({ minutes: 60 }).toUTC().toJSDate(),
      token: randomUUID(),
      status: HoldStatus.ACTIVE,
      expiresAt: DateTime.now().plus({ minutes: 10 }).toJSDate(),
    },
  });

  // An expired hold from earlier today.
  await prisma.bookingHold.create({
    data: {
      organizationId: organization.id,
      branchId: mainBranch.id,
      staffId: staffOne.id,
      serviceId: quickService.id,
      startAt: today.plus({ hours: 8 }).toUTC().toJSDate(),
      blockedFrom: today.plus({ hours: 8 }).toUTC().toJSDate(),
      blockedUntil: today.plus({ hours: 8, minutes: 30 }).toUTC().toJSDate(),
      token: randomUUID(),
      status: HoldStatus.EXPIRED,
      expiresAt: DateTime.now().minus({ hours: 2 }).toJSDate(),
    },
  });

  await prisma.notification.create({
    data: {
      organizationId: organization.id,
      recipientCustomerId: customers[0].id,
      channel: NotificationChannel.EMAIL,
      type: NotificationType.BOOKING_CONFIRMED,
      status: NotificationStatus.SENT,
      subject: 'Thank you for your visit',
      body: 'We hope you enjoyed your appointment!',
      dedupeKey: `seed-thankyou-${completedBooking.id}`,
      isRead: true,
      readAt: new Date(),
    },
  });

  await prisma.auditLog.create({
    data: {
      organizationId: organization.id,
      actorId: owner.id,
      action: 'organization.seeded',
      entityType: 'Organization',
      entityId: organization.id,
      newValues: { name: organization.name },
    },
  });

  console.log(`  Owner:   owner@${input.slug}.test / ${PASSWORD}`);
  console.log(`  Admin:   admin@${input.slug}.test / ${PASSWORD}`);
  console.log(`  Manager: manager@${input.slug}.test / ${PASSWORD}`);
  console.log(`  Staff 1: staff1@${input.slug}.test / ${PASSWORD}`);
  console.log(`  Staff 2: staff2@${input.slug}.test / ${PASSWORD}`);

  return { organization, manager, owner };
}

async function main() {
  console.log('Seeding Bookify Platform API database...');

  await seedOrganization({
    name: 'Acme Wellness Clinic',
    slug: 'acme-wellness',
    timezone: 'Europe/Berlin',
    currency: 'EUR',
  });

  await seedOrganization({
    name: 'Bright Smile Studio',
    slug: 'bright-smile',
    timezone: 'America/New_York',
    currency: 'USD',
  });

  console.log('\nSeed complete. Two organizations created, demonstrating full tenant isolation.');
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
