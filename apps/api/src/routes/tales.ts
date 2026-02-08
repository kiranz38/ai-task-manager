import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import { CreateTaleSchema } from '@forge/shared';
import { getDb } from '../lib/db';
import { validateSoftwareTask } from '../lib/task-validator';

export const talesRouter = Router();

// GET /api/tales
talesRouter.get('/', (_req, res) => {
  const db = getDb();
  const tales = db.prepare(`
    SELECT t.*, COUNT(j.id) as jobCount
    FROM tales t
    LEFT JOIN jobs j ON j.taleId = t.id
    GROUP BY t.id
    ORDER BY t.createdAt DESC
  `).all();
  res.json(tales);
});

// POST /api/tales
talesRouter.post('/', (req, res) => {
  const parsed = CreateTaleSchema.safeParse(req.body);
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
  const id = uuid();
  const now = new Date().toISOString();
  db.prepare('INSERT INTO tales (id, title, description, createdAt) VALUES (?, ?, ?, ?)').run(
    id, parsed.data.title, parsed.data.description, now
  );

  const tale = db.prepare('SELECT *, 0 as jobCount FROM tales WHERE id = ?').get(id);
  res.status(201).json(tale);
});

// GET /api/tales/:id
talesRouter.get('/:id', (req, res) => {
  const db = getDb();
  const tale = db.prepare(`
    SELECT t.*, COUNT(j.id) as jobCount
    FROM tales t
    LEFT JOIN jobs j ON j.taleId = t.id
    WHERE t.id = ?
    GROUP BY t.id
  `).get(req.params.id);

  if (!tale) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Tale not found' } });
    return;
  }
  res.json(tale);
});
