import { getDb } from './db';

const PLAN_LIMIT = 20;
const AGENT_LIMIT = 5;

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function ensureRow(date: string) {
  const db = getDb();
  db.prepare('INSERT OR IGNORE INTO quota_usage (date, planCount, agentCount) VALUES (?, 0, 0)').run(date);
}

export function getQuota() {
  const date = today();
  ensureRow(date);
  const db = getDb();
  const row = db.prepare('SELECT * FROM quota_usage WHERE date = ?').get(date) as {
    date: string; planCount: number; agentCount: number;
  };
  return {
    date: row.date,
    planCount: row.planCount,
    agentCount: row.agentCount,
    planLimit: PLAN_LIMIT,
    agentLimit: AGENT_LIMIT,
  };
}

export function incrementPlan(): boolean {
  const date = today();
  ensureRow(date);
  const db = getDb();
  const row = db.prepare('SELECT planCount FROM quota_usage WHERE date = ?').get(date) as { planCount: number };
  if (row.planCount >= PLAN_LIMIT) return false;
  db.prepare('UPDATE quota_usage SET planCount = planCount + 1 WHERE date = ?').run(date);
  return true;
}

export function incrementAgent(): boolean {
  const date = today();
  ensureRow(date);
  const db = getDb();
  const row = db.prepare('SELECT agentCount FROM quota_usage WHERE date = ?').get(date) as { agentCount: number };
  if (row.agentCount >= AGENT_LIMIT) return false;
  db.prepare('UPDATE quota_usage SET agentCount = agentCount + 1 WHERE date = ?').run(date);
  return true;
}
