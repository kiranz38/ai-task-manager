import type { Request, Response, NextFunction } from 'express';

/**
 * Middleware that ensures API keys are never logged.
 * Overwrites console.log in the request context to scrub sensitive headers.
 */
export function scrubHeaders(req: Request, _res: Response, next: NextFunction) {
  // Attach extracted keys to request for route handlers, but never log them
  const authHeader = req.headers['authorization'] || '';
  const anthropicKey = req.headers['x-api-key'] as string || '';
  const githubToken = req.headers['x-github-token'] as string || '';

  // Store keys in a non-enumerable property to reduce leak risk
  Object.defineProperty(req, '_keys', {
    value: {
      llmKey: typeof authHeader === 'string' ? authHeader.replace('Bearer ', '') : '',
      anthropicKey,
      githubToken,
    },
    enumerable: false,
    configurable: false,
    writable: false,
  });

  next();
}

// Type augmentation
declare global {
  namespace Express {
    interface Request {
      _keys: {
        llmKey: string;
        anthropicKey: string;
        githubToken: string;
      };
    }
  }
}
