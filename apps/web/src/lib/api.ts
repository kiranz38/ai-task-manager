const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

interface RequestOptions {
  method?: string;
  body?: unknown;
  provider?: string;
}

function getStoredSettings() {
  if (typeof window === 'undefined') return { provider: null, github: null };
  try {
    const provider = JSON.parse(localStorage.getItem('forge_provider') || 'null');
    const github = JSON.parse(localStorage.getItem('forge_github') || 'null');
    return { provider, github };
  } catch {
    return { provider: null, github: null };
  }
}

export async function api<T = unknown>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body } = options;
  const settings = getStoredSettings();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  // Add BYOK headers
  if (settings.provider?.apiKey) {
    if (settings.provider.provider === 'anthropic') {
      headers['x-api-key'] = settings.provider.apiKey;
    } else {
      headers['Authorization'] = `Bearer ${settings.provider.apiKey}`;
    }
  }

  // Add GitHub token
  if (settings.github?.token) {
    headers['x-github-token'] = settings.github.token;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await res.json();

  if (!res.ok) {
    const error = data?.error || { code: 'UNKNOWN', message: 'Request failed' };
    throw new ApiError(error.code, error.message, res.status);
  }

  return data as T;
}

export class ApiError extends Error {
  constructor(
    public code: string,
    message: string,
    public status: number
  ) {
    super(message);
    this.name = 'ApiError';
  }
}
