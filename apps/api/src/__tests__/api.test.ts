import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';
import { closeDb } from '../lib/db';
import path from 'path';
import fs from 'fs';
import type { Express } from 'express';

let app: Express;
const testDbPath = path.join(__dirname, '../../test.db');

beforeAll(() => {
  // Clean up any existing test db
  try { fs.unlinkSync(testDbPath); } catch { /* ignore */ }
  app = createApp(testDbPath);
});

afterAll(() => {
  closeDb();
  try { fs.unlinkSync(testDbPath); } catch { /* ignore */ }
});

describe('Health', () => {
  it('GET /api/health returns ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });
});

describe('Tales', () => {
  let taleId: string;

  it('POST /api/tales creates a tale', async () => {
    const res = await request(app)
      .post('/api/tales')
      .send({ title: 'Test Tale', description: 'A test tale description' });
    expect(res.status).toBe(201);
    expect(res.body.title).toBe('Test Tale');
    expect(res.body.id).toBeDefined();
    taleId = res.body.id;
  });

  it('GET /api/tales lists tales', async () => {
    const res = await request(app).get('/api/tales');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThan(0);
  });

  it('POST /api/tales rejects empty title', async () => {
    const res = await request(app)
      .post('/api/tales')
      .send({ title: '', description: 'no title' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('Jobs', () => {
  let taleId: string;
  let jobId: string;

  beforeAll(async () => {
    const res = await request(app)
      .post('/api/tales')
      .send({ title: 'Tale for Jobs', description: 'test' });
    taleId = res.body.id;
  });

  it('POST /api/tales/:taleId/jobs creates a job', async () => {
    const res = await request(app)
      .post(`/api/tales/${taleId}/jobs`)
      .send({ title: 'Test Job', description: 'A test job', assigneeName: 'Dev' });
    expect(res.status).toBe(201);
    expect(res.body.title).toBe('Test Job');
    expect(res.body.status).toBe('todo');
    jobId = res.body.id;
  });

  it('GET /api/tales/:taleId/jobs lists jobs', async () => {
    const res = await request(app).get(`/api/tales/${taleId}/jobs`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(1);
  });

  it('PATCH /api/jobs/:id updates job', async () => {
    const res = await request(app)
      .patch(`/api/jobs/${jobId}`)
      .send({ status: 'in_progress' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('in_progress');
  });
});

describe('Quota', () => {
  it('GET /api/quota returns quota info', async () => {
    const res = await request(app).get('/api/quota');
    expect(res.status).toBe(200);
    expect(res.body.planLimit).toBe(20);
    expect(res.body.agentLimit).toBe(5);
  });
});

describe('LLM', () => {
  it('POST /api/llm/test rejects missing API key', async () => {
    const res = await request(app)
      .post('/api/llm/test')
      .send({ provider: 'openai' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('MISSING_KEY');
  });
});

describe('GitHub', () => {
  it('POST /api/github/test rejects missing token', async () => {
    const res = await request(app)
      .post('/api/github/test')
      .send({ repoOwner: 'test', repoName: 'repo' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('MISSING_TOKEN');
  });
});
