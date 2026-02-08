import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { talesRouter } from './routes/tales';
import { jobsRouter } from './routes/jobs';
import { llmRouter } from './routes/llm';
import { githubRouter } from './routes/github';
import { agentRouter } from './routes/agent';
import { initDb } from './lib/db';
import { scrubHeaders } from './middleware/scrub-headers';

export function createApp(dbPath?: string) {
  const app = express();

  // Initialize database
  initDb(dbPath);

  // Middleware
  app.use(cors({
    origin: ['http://localhost:3000', 'http://localhost:3003', 'http://127.0.0.1:3000', 'http://127.0.0.1:3003'],
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization', 'x-api-key', 'x-github-token'],
  }));
  app.use(express.json({ limit: '1mb' }));
  app.use(scrubHeaders);

  // Rate limiting
  const limiter = rateLimit({
    windowMs: 60 * 1000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: { code: 'RATE_LIMITED', message: 'Too many requests, try again later.' } },
  });
  app.use('/api', limiter);

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // Routes
  app.use('/api/tales', talesRouter);
  app.use('/api', jobsRouter);
  app.use('/api/llm', llmRouter);
  app.use('/api/github', githubRouter);
  app.use('/api', agentRouter);

  // Global error handler
  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('[Error]', err.message);
    res.status(500).json({
      error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' },
    });
  });

  return app;
}
