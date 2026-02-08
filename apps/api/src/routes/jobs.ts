import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import { CreateJobSchema, UpdateJobSchema } from '@forge/shared';
import { getDb } from '../lib/db';
import { getQuota } from '../lib/quota';
import { validateSoftwareTask } from '../lib/task-validator';

export const jobsRouter = Router();

// GET /api/tales/:taleId/jobs
jobsRouter.get('/tales/:taleId/jobs', (req, res) => {
  const db = getDb();
  const jobs = db.prepare('SELECT * FROM jobs WHERE taleId = ? ORDER BY createdAt DESC').all(req.params.taleId);
  res.json(jobs);
});

// POST /api/tales/:taleId/jobs
jobsRouter.post('/tales/:taleId/jobs', (req, res) => {
  const parsed = CreateJobSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: { code: 'VALIDATION_ERROR', message: 'Invalid input', details: parsed.error.issues },
    });
    return;
  }

  // Validate this is a software engineering task
  const validationError = validateSoftwareTask(parsed.data.title, parsed.data.description);
  if (validationError) {
    res.status(422).json({
      error: { code: 'INVALID_TASK', message: validationError },
    });
    return;
  }

  const db = getDb();
  // Verify tale exists
  const tale = db.prepare('SELECT id FROM tales WHERE id = ?').get(req.params.taleId);
  if (!tale) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Tale not found' } });
    return;
  }

  const id = uuid();
  const now = new Date().toISOString();
  db.prepare(
    'INSERT INTO jobs (id, taleId, title, description, assigneeName, status, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(id, req.params.taleId, parsed.data.title, parsed.data.description, parsed.data.assigneeName, 'todo', now);

  const job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(id);
  res.status(201).json(job);
});

// GET /api/jobs/:id
jobsRouter.get('/jobs/:id', (req, res) => {
  const db = getDb();
  const job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(req.params.id);
  if (!job) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Job not found' } });
    return;
  }
  res.json(job);
});

// PATCH /api/jobs/:id
jobsRouter.patch('/jobs/:id', (req, res) => {
  const parsed = UpdateJobSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: { code: 'VALIDATION_ERROR', message: 'Invalid input', details: parsed.error.issues },
    });
    return;
  }

  const db = getDb();
  const existing = db.prepare('SELECT * FROM jobs WHERE id = ?').get(req.params.id);
  if (!existing) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Job not found' } });
    return;
  }

  const updates: string[] = [];
  const values: unknown[] = [];

  for (const [key, value] of Object.entries(parsed.data)) {
    if (value !== undefined) {
      updates.push(`${key} = ?`);
      values.push(value);
    }
  }

  if (updates.length > 0) {
    values.push(req.params.id);
    db.prepare(`UPDATE jobs SET ${updates.join(', ')} WHERE id = ?`).run(...values);
  }

  const job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(req.params.id);
  res.json(job);
});

// GET /api/quota
jobsRouter.get('/quota', (_req, res) => {
  res.json(getQuota());
});
