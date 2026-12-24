import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { createApp } from '../src/app';

let mongo: MongoMemoryServer;
let app: ReturnType<typeof createApp>;
let token: string;
let apiKey: string;
let deviceId: string;

beforeAll(async () => {
  process.env.JWT_SECRET = 'test_secret';
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  app = createApp();
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

describe('auth', () => {
  it('registers a device and returns credentials', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: 'test-phone' });
    expect(res.status).toBe(201);
    expect(res.body.deviceId).toMatch(/^dev_/);
    expect(res.body.apiKey).toBeTruthy();
    expect(res.body.token).toBeTruthy();
    token = res.body.token;
    apiKey = res.body.apiKey;
    deviceId = res.body.deviceId;
  });
});

describe('sync', () => {
  const payload = {
    calls: [
      { callerNumber: '+911234567890', type: 'incoming', duration: 42, timestamp: new Date().toISOString() },
      { callerNumber: 'bad', type: 'nope', duration: -1, timestamp: 'not-a-date' }, // rejected
    ],
    sms: [
      { senderNumber: '+919999999999', messageBody: 'hello', direction: 'inbound', timestamp: new Date().toISOString() },
    ],
    notifications: [
      { app_name: 'WhatsApp', title: 'New message', body: 'Hi there', timestamp: new Date().toISOString() },
    ],
  };

  it('accepts unauthenticated requests via public-ingest device', async () => {
    const res = await request(app).post('/api/data/sync').send(payload);
    expect(res.status).toBe(200);
    expect(res.body.deviceId).toBe('public-ingest');
  });

  it('accepts JWT auth and upserts batch', async () => {
    const res = await request(app)
      .post('/api/data/sync')
      .set('Authorization', `Bearer ${token}`)
      .send(payload);
    expect(res.status).toBe(200);
    expect(res.body.calls.inserted).toBe(1);
    expect(res.body.calls.rejected).toBe(1);
    expect(res.body.sms.inserted).toBe(1);
    expect(res.body.notifications.inserted).toBe(1);
  });

  it('dedupes identical records on re-sync', async () => {
    const res = await request(app)
      .post('/api/data/sync')
      .set(`X-API-Key`, `${deviceId}:${apiKey}`)
      .send(payload);
    expect(res.status).toBe(200);
    expect(res.body.calls.inserted).toBe(0);
    expect(res.body.sms.inserted).toBe(0);
    expect(res.body.notifications.inserted).toBe(0);
  });
});

describe('dashboard', () => {
  it('returns recent records and stats', async () => {
    const recent = await request(app)
      .get('/api/dashboard/recent')
      .set('Authorization', `Bearer ${token}`);
    expect(recent.status).toBe(200);
    // 3 records from the JWT device + 3 from the unauthenticated public-ingest device
    expect(recent.body.count).toBe(6);

    const stats = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${token}`);
    expect(stats.status).toBe(200);
    expect(stats.body.today.calls).toBe(2);
    expect(stats.body.today.sms).toBe(2);
    expect(stats.body.activeDevices).toBe(2);
  });
});
