import { randomUUID } from 'crypto';

import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { DateTime } from 'luxon';
import request from 'supertest';

import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { MetricsService } from '../src/infrastructure/metrics/metrics.service';

/** Runs against a real PostgreSQL and Redis; see "Tests" in the README. */
describe('Bookify API (e2e)', () => {
  let app: NestExpressApplication;
  let token: string;
  let ownerId: string;

  const slug = `e2e-${randomUUID().slice(0, 8)}`;
  const credentials = { email: `owner@${slug}.test`, password: 'e2e-Passw0rd!' };

  const http = () => request(app.getHttpServer());
  const post = async (path: string, body: object) => {
    const response = await http()
      .post(`/api/v1/${path}`)
      .set('Authorization', `Bearer ${token}`)
      .send(body);
    expect({ path, status: response.status, body: response.body }).toMatchObject({ status: 201 });
    return response.body.data;
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.init();

    const response = await http()
      .post('/api/v1/auth/register')
      .send({
        organizationName: 'E2E Clinic',
        slug,
        timezone: 'Asia/Baku',
        currency: 'AZN',
        ownerFirstName: 'Test',
        ownerLastName: 'Owner',
        ownerEmail: credentials.email,
        ownerPassword: credentials.password,
      })
      .expect(201);
    token = response.body.data.tokens.accessToken;
    ownerId = response.body.data.user.id;
  });

  afterAll(async () => {
    await app?.close();
  });

  it('reports liveness and readiness', async () => {
    await http().get('/health').expect(200);
    const ready = await http().get('/ready').expect(200);
    expect(ready.body.data.details).toMatchObject({
      database: { status: 'up' },
      redis: { status: 'up' },
    });
  });

  it('propagates the request ID', async () => {
    await http().get('/health').set('x-request-id', 'trace-1').expect('x-request-id', 'trace-1');
    const response = await http().get('/api/v1/auth/me').expect(401);
    expect(response.headers['x-request-id']).toBeDefined();
  });

  it('records request metrics by route pattern', async () => {
    await http().get('/health').expect(200);
    const metrics = await app.get(MetricsService).registry.metrics();
    expect(metrics).toContain(
      'http_request_duration_seconds_count{method="GET",route="/health",status="200"}',
    );
  });

  it('logs in and rejects a wrong password', async () => {
    await http().post('/api/v1/auth/login').send(credentials).expect(200);
    await http()
      .post('/api/v1/auth/login')
      .send({ ...credentials, password: 'wrong-password' })
      .expect(401);
  });

  it('rejects unknown fields', async () => {
    await http()
      .post('/api/v1/auth/login')
      .send({ ...credentials, isAdmin: true })
      .expect(400);
  });

  describe('bookings', () => {
    let booking: Record<string, string>;

    beforeAll(async () => {
      const branch = await post('branches', {
        name: 'Main',
        code: 'MAIN',
        timezone: 'Asia/Baku',
      });
      const service = await post('services', {
        name: 'Consultation',
        durationMinutes: 30,
        price: 50,
        currency: 'AZN',
        branchIds: [branch.id],
      });
      const staff = await post('staff', {
        userId: ownerId,
        displayName: 'Dr. Test',
        branchIds: [branch.id],
        services: [{ serviceId: service.id }],
      });
      const customer = await post('customers', { firstName: 'Ali', lastName: 'Test' });
      booking = {
        branchId: branch.id,
        serviceId: service.id,
        staffId: staff.id,
        customerId: customer.id,
      };
    });

    const book = (startAt: Date, idempotencyKey?: string) => {
      const req = http().post('/api/v1/bookings').set('Authorization', `Bearer ${token}`);
      if (idempotencyKey) void req.set('idempotency-key', idempotencyKey);
      return req.send({ ...booking, startAt: startAt.toISOString() });
    };
    const inDays = (days: number) => new Date(Date.now() + days * 86_400_000);

    it('lets only one of several concurrent requests take a slot', async () => {
      // Several rounds, because deadlocks only show with some timings.
      for (let day = 4; day < 12; day += 1) {
        const startAt = inDays(day);
        const responses = await Promise.all(Array.from({ length: 5 }, () => book(startAt)));
        expect(responses.map((response) => response.status).sort()).toEqual([
          201, 409, 409, 409, 409,
        ]);
      }
    });

    it('lets only one of several concurrent requests hold a slot', async () => {
      const { branchId, serviceId, staffId } = booking;
      for (let day = 12; day < 20; day += 1) {
        const body = { branchId, serviceId, staffId, startAt: inDays(day).toISOString() };
        const responses = await Promise.all(
          Array.from({ length: 5 }, () =>
            http().post('/api/v1/holds').set('Authorization', `Bearer ${token}`).send(body),
          ),
        );
        expect(responses.map((response) => response.status).sort()).toEqual([
          201, 409, 409, 409, 409,
        ]);
      }
    });

    it('offers free slots inside working hours and drops a slot once it is held', async () => {
      const { branchId, serviceId, staffId } = booking;
      const day = DateTime.now().setZone('Asia/Baku').plus({ days: 25 });
      const date = day.toISODate() as string;
      await post('schedules/weekly', {
        staffId,
        branchId,
        dayOfWeek: day.setLocale('en').toFormat('cccc').toUpperCase(),
        startLocalTime: '09:00',
        endLocalTime: '11:00',
        effectiveFrom: DateTime.now().toISODate(),
      });
      const slots = async (serviceBranch: Record<string, string>) => {
        const response = await http()
          .get(`/api/v1/public/organizations/${slug}/availability`)
          .query({ ...serviceBranch, dateFrom: date, dateTo: date })
          .expect(200);
        return response.body.data.flatMap((group: { slots: { startAt: string }[] }) =>
          group.slots.map((slot) => slot.startAt),
        );
      };

      const first = day.set({ hour: 9, minute: 0, second: 0, millisecond: 0 }).toUTC().toISO();
      expect(await slots({ branchId, serviceId })).toContain(first);

      await post('holds', { branchId, serviceId, staffId, startAt: first });
      expect(await slots({ branchId, serviceId, staffId })).not.toContain(first);
    });

    it('returns the same booking when a request is retried with its idempotency key', async () => {
      const startAt = inDays(3);
      const key = randomUUID();
      const first = await book(startAt, key).expect(201);
      const retry = await book(startAt, key).expect(201);
      expect(retry.body.data.id).toBe(first.body.data.id);
    });
  });
});
