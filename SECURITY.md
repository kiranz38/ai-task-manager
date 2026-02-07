# Security Notes

## BYOK (Bring Your Own Key)

Forge uses a BYOK model. Users supply their own API keys for LLM providers (OpenAI, Anthropic, Azure OpenAI) and GitHub.

### Key Handling

- **Storage**: Keys are stored ONLY in the user's browser (`localStorage`). The server never writes keys to the database, files, or any persistent storage.
- **Transport**: Keys are sent per-request via HTTP headers (`Authorization`, `x-api-key`, `x-github-token`). Use HTTPS in production.
- **Logging**: The server middleware scrubs all sensitive headers before any logging occurs. Keys are never printed to stdout, stderr, or log files.
- **Memory**: Keys exist in server memory only for the duration of a single request. They are not cached, pooled, or stored in global state.

### Headers Used

| Provider | Header | Format |
|----------|--------|--------|
| OpenAI | `Authorization` | `Bearer sk-...` |
| Anthropic | `x-api-key` | `sk-ant-...` |
| Azure OpenAI | `Authorization` | `Bearer <key>` |
| GitHub | `x-github-token` | `ghp_...` |

### Recommendations for Production

1. **Use HTTPS** — Keys are sent in headers. Without TLS they are visible in transit.
2. **Encrypt localStorage** — For MVP, keys are stored in plain localStorage. In production, consider encrypting with a user-derived key or using a browser keystore.
3. **CSP Headers** — Add Content-Security-Policy headers to prevent XSS attacks that could exfiltrate keys from localStorage.
4. **Audit Logging** — Log the *usage* of keys (which endpoints, timestamps) without logging the keys themselves.
5. **Key Rotation** — Encourage users to use scoped, rotatable API keys rather than master keys.
6. **GitHub Token Scope** — Recommend users create fine-grained PATs with minimal permissions (repo read/write on specific repos only).

### CORS

CORS is restricted to `localhost:3000` (the frontend) in development. For production, configure the allowed origins appropriately.

### Rate Limiting

A basic per-IP rate limiter (100 req/min) is applied to all `/api` routes to prevent abuse.

### Quotas

Daily usage limits (20 plan runs, 5 agent runs) prevent runaway costs. These are tracked in the local SQLite database.

### Path Traversal Protection

The agent's file operations validate that all resolved paths remain within the workspace directory. Paths containing `../` or resolving outside the workspace are rejected.

### File Size Limits

- Individual file: 200KB max
- Total files per run: 30 max
- Prompt size: 40,000 characters max
- Request body: 1MB max
