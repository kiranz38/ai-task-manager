# Forge - AI Work Manager

Forge is a one-screen AI work manager that turns high-level **Tales** into assignable **Jobs** and lets you run a stateless coding agent that creates GitHub Pull Requests.

## Architecture

```
apps/
  web/     → Next.js 14 (App Router) + Tailwind + Zustand + TanStack Query
  api/     → Express + TypeScript + SQLite (better-sqlite3)
packages/
  shared/  → Zod schemas shared between frontend and backend
```

## Quick Start

### Prerequisites

- Node.js 20+
- pnpm 9+

### Setup

```bash
# Install dependencies
pnpm install

# Start both frontend and backend
pnpm dev
```

- **Frontend**: http://localhost:3000
- **Backend**: http://localhost:3001

### Environment

Copy `.env.example` to `.env` in the repo root. Default values work out of the box:

```
API_PORT=3001
DB_PATH=./forge.db
NEXT_PUBLIC_API_URL=http://localhost:3001/api
```

## Usage

1. **Create a Tale** — A high-level objective (e.g., "Add user authentication").
2. **Create Jobs** — Break the Tale into specific tasks with assignees.
3. **Configure Provider** — Click "Provider Settings" and enter your API key (OpenAI, Anthropic, or Azure OpenAI).
4. **Generate Plan** — Uses a cheaper model to create a development plan for the job.
5. **Run Agent** — Uses a stronger model to generate code changes. If GitHub is configured, it creates a PR. Otherwise, it shows a dry-run diff.

### GitHub Integration

1. Click "GitHub Settings".
2. Enter repo owner, name, base branch, and a GitHub Personal Access Token.
3. Click "Test Connection" to verify access.
4. When you run the agent, it will create a branch and open a PR.

### Demo Mode

If no provider key is set, you can still browse the UI, create Tales and Jobs, but agent execution is disabled. A banner will prompt you to connect a provider.

## Cost & Safety Controls

- **Daily quotas**: 20 plan runs + 5 agent runs per day (configurable in `apps/api/src/lib/quota.ts`).
- **Token estimation**: `chars / 4` stored per run.
- **Prompt size cap**: 40,000 characters max.
- **Rate limiting**: 100 requests/minute per IP.

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | /api/health | Health check |
| GET | /api/tales | List tales |
| POST | /api/tales | Create tale |
| GET | /api/tales/:id | Get tale |
| GET | /api/tales/:taleId/jobs | List jobs for tale |
| POST | /api/tales/:taleId/jobs | Create job |
| GET | /api/jobs/:id | Get job |
| PATCH | /api/jobs/:id | Update job |
| GET | /api/quota | Get quota usage |
| POST | /api/llm/test | Test LLM provider key |
| POST | /api/llm/plan | Generate plan |
| POST | /api/llm/execute | Execute code generation |
| POST | /api/jobs/:id/run | Run agent (full pipeline) |
| GET | /api/jobs/:id/runs | List agent runs |
| POST | /api/github/test | Test GitHub connection |

## Tests

```bash
cd apps/api
pnpm test
```

Runs integration tests with vitest + supertest covering:
- Tale CRUD
- Job CRUD
- Quota enforcement
- LLM endpoint key validation
- GitHub endpoint token validation

## Tech Stack

- **Frontend**: Next.js 14, TypeScript, Tailwind CSS, Zustand, TanStack Query
- **Backend**: Express, TypeScript, SQLite (better-sqlite3), Zod
- **LLM**: OpenAI / Anthropic / Azure OpenAI (BYOK)
- **VCS**: GitHub API (Octokit-style via fetch)

## Security

See [SECURITY.md](./SECURITY.md) for details on the BYOK model and key handling.
