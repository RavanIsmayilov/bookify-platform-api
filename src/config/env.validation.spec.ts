import 'reflect-metadata';

import { validateEnv } from './env.validation';

const required = {
  DATABASE_URL: 'postgresql://localhost/bookify',
  JWT_ACCESS_SECRET: 'a',
  JWT_REFRESH_SECRET: 'b',
  PAYMENTS_WEBHOOK_SECRET: 'c',
};

describe('validateEnv', () => {
  it('converts numeric strings, which is how the environment provides them', () => {
    expect(validateEnv({ ...required, PORT: '8080', REDIS_PORT: '6380' })).toMatchObject({
      PORT: 8080,
      REDIS_PORT: 6380,
    });
  });

  it('rejects an invalid port and a missing secret', () => {
    expect(() => validateEnv({ ...required, PORT: '70000' })).toThrow('PORT');
    expect(() => validateEnv({ ...required, JWT_ACCESS_SECRET: undefined })).toThrow(
      'JWT_ACCESS_SECRET',
    );
  });
});
