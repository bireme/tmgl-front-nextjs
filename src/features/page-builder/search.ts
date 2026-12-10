import { searchUrl } from '@/helpers/search';

/** Preserve the editorial search scope as the user adds a free-text query. */
export function portalSearchUrl(base: string | undefined, strategy: string, query: string): string {
  const configured = new URL(searchUrl(base, ''));
  const original = base ? new URL(base).searchParams.get('q') || '' : '';
  const clauses = [original, strategy, query].map((s) => s.trim()).filter(Boolean);
  if (clauses.length) configured.searchParams.set('q', clauses.length === 1 ? clauses[0] : clauses.map((s) => `(${s})`).join(' AND '));
  return configured.href;
}
