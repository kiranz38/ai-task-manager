/**
 * Validates that a task (Tale or Job) is a legitimate software engineering task.
 * Returns null if valid, or an error message if invalid.
 */

// Keywords that indicate software/code tasks
const ALLOWED_KEYWORDS = [
  // General dev
  'api', 'endpoint', 'route', 'handler', 'middleware', 'controller',
  'frontend', 'backend', 'fullstack', 'full-stack', 'server', 'client',
  'database', 'db', 'schema', 'migration', 'query', 'sql', 'nosql',
  'component', 'page', 'view', 'layout', 'template', 'ui', 'ux',
  'function', 'class', 'module', 'package', 'library', 'framework',
  'bug', 'fix', 'patch', 'hotfix', 'debug', 'error', 'issue',
  'feature', 'implement', 'build', 'create', 'develop', 'code',
  'refactor', 'optimize', 'performance', 'cache', 'caching',
  'test', 'unit test', 'integration test', 'e2e', 'testing', 'spec',
  'deploy', 'deployment', 'ci', 'cd', 'pipeline', 'docker', 'kubernetes',
  'auth', 'authentication', 'authorization', 'login', 'signup', 'oauth', 'jwt', 'session',
  'crud', 'rest', 'graphql', 'grpc', 'websocket', 'webhook',
  'config', 'configuration', 'environment', 'env', 'setup', 'install',
  'dependency', 'dependencies', 'upgrade', 'update', 'version',
  'git', 'branch', 'merge', 'commit', 'pr', 'pull request',
  'lint', 'format', 'prettier', 'eslint', 'typescript', 'javascript',
  'python', 'java', 'rust', 'go', 'ruby', 'php', 'swift', 'kotlin',
  'react', 'next', 'vue', 'angular', 'svelte', 'express', 'fastapi', 'django', 'flask',
  'node', 'deno', 'bun', 'npm', 'pnpm', 'yarn',
  'html', 'css', 'tailwind', 'sass', 'scss', 'styled',
  'form', 'validation', 'input', 'modal', 'dialog', 'toast', 'notification',
  'table', 'list', 'grid', 'chart', 'graph', 'dashboard',
  'file', 'upload', 'download', 'stream', 'parse', 'serialize',
  'encrypt', 'decrypt', 'hash', 'security', 'xss', 'csrf', 'cors',
  'log', 'logging', 'monitor', 'monitoring', 'metrics', 'alert',
  'email', 'notification', 'push', 'sms', 'messaging',
  'payment', 'stripe', 'checkout', 'cart', 'order',
  'search', 'filter', 'sort', 'pagination', 'infinite scroll',
  'image', 'video', 'media', 'asset', 'cdn', 'storage', 's3',
  'mobile', 'responsive', 'pwa', 'native', 'app',
  'algorithm', 'data structure', 'recursion', 'iteration',
  'microservice', 'monolith', 'architecture', 'design pattern',
  'queue', 'worker', 'job', 'cron', 'scheduler', 'background',
  'socket', 'tcp', 'http', 'https', 'request', 'response',
  'json', 'xml', 'csv', 'yaml', 'toml', 'protobuf',
  'orm', 'prisma', 'sequelize', 'typeorm', 'drizzle', 'knex',
  'redux', 'zustand', 'state', 'store', 'context', 'provider',
  'hook', 'effect', 'memo', 'callback', 'ref', 'render',
  'webpack', 'vite', 'esbuild', 'rollup', 'bundle', 'build',
  'terraform', 'aws', 'gcp', 'azure', 'cloud', 'infrastructure',
  'sdk', 'cli', 'tool', 'script', 'automation',
  'readme', 'documentation', 'docs', 'changelog', 'comment',
  'interface', 'type', 'generic', 'enum', 'struct', 'trait',
  'async', 'await', 'promise', 'callback', 'event', 'listener',
  'regex', 'pattern', 'match', 'replace', 'transform',
  'rate limit', 'throttle', 'debounce', 'retry',
  'accessibility', 'a11y', 'i18n', 'l10n', 'locale', 'translation',
  'ssr', 'ssg', 'isr', 'hydration', 'rendering',
  'proxy', 'gateway', 'load balancer', 'reverse proxy', 'nginx',
  'container', 'pod', 'service', 'ingress', 'helm',
  'repo', 'repository', 'codebase', 'workspace', 'monorepo',
  'variable', 'constant', 'parameter', 'argument', 'return',
  'import', 'export', 'require', 'inject', 'dependency injection',
  'singleton', 'factory', 'observer', 'strategy', 'adapter',
  'button', 'link', 'nav', 'menu', 'sidebar', 'header', 'footer',
  'card', 'badge', 'icon', 'avatar', 'spinner', 'skeleton',
  'dropdown', 'select', 'checkbox', 'radio', 'toggle', 'switch',
  'tab', 'accordion', 'carousel', 'slider', 'tooltip', 'popover',
  'dark mode', 'theme', 'color', 'font', 'spacing', 'animation',
  'software', 'program', 'application', 'system', 'platform',
  'add', 'remove', 'delete', 'update', 'modify', 'change', 'edit',
  'integrate', 'integration', 'connect', 'connector', 'adapter',
  'migrate', 'migration', 'port', 'porting', 'convert',
  'plugin', 'extension', 'addon', 'widget',
];

// Patterns that clearly indicate non-software tasks
const REJECTED_PATTERNS = [
  /\b(grocery|groceries|shopping list|buy food|cook|recipe|meal)\b/i,
  /\b(homework|essay|thesis|dissertation|book report)\b/i,
  /\b(workout|exercise|gym|diet|weight loss|calories)\b/i,
  /\b(travel|vacation|flight|hotel|booking|itinerary)\b/i,
  /\b(birthday|wedding|party|invitation|rsvp)\b/i,
  /\b(resume|cover letter|job application|interview prep)\b/i,
  /\b(poem|poetry|story|novel|fiction|creative writing)\b/i,
  /\b(horoscope|astrology|fortune|tarot)\b/i,
  /\b(medical|diagnosis|symptoms|prescription|medication)\b/i,
  /\b(legal advice|lawsuit|court|attorney|lawyer)\b/i,
  /\b(real estate|mortgage|rent|lease|apartment)\b/i,
  /\b(stock|trading|forex|crypto|bitcoin|investment advice)\b/i,
  /\b(prayer|sermon|worship|religious)\b/i,
  /\b(dating|relationship|love letter|breakup)\b/i,
  /\b(fake|forged|counterfeit|impersonate|phishing)\b/i,
  /\b(hack into|crack password|exploit vulnerability|ddos|malware)\b/i,
];

export function validateSoftwareTask(title: string, description: string): string | null {
  const combined = `${title} ${description}`.toLowerCase();

  // Check for explicitly rejected patterns
  for (const pattern of REJECTED_PATTERNS) {
    if (pattern.test(combined)) {
      return 'This does not appear to be a software engineering task. Forge is designed for code-based implementation tasks only.';
    }
  }

  // Check if at least one software keyword is present in title or description
  const hasKeyword = ALLOWED_KEYWORDS.some(kw => combined.includes(kw.toLowerCase()));

  if (!hasKeyword) {
    // Give benefit of the doubt for very short titles (might be abbreviated)
    // but require description to have some signal
    if (title.length < 10 && !description) {
      return 'Please provide a more descriptive title or add a description. Forge requires tasks to be software engineering related.';
    }

    // Check for common programming-adjacent words that might not be in the list
    const codeSignals = /\b(v\d|\.js|\.ts|\.py|\.go|\.rs|\.java|\.rb|\.php|\.cs|\.cpp|\.h|src\/|lib\/|app\/|pkg\/|cmd\/|#\d+|PR\s*#|issue\s*#)\b/i;
    if (codeSignals.test(combined)) {
      return null; // Looks code-related
    }

    return 'This does not appear to be a software engineering task. Please describe a code-based implementation, bug fix, feature, or technical task.';
  }

  return null;
}
