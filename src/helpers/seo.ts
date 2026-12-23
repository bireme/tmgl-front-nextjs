export const IS_PRODUCTION = process.env.PRODUCTION === "true";

/** Shared by HTML metadata, internal links, robots and the sitemap. */
export const SITE_ORIGIN = new URL(
  process.env.NEXT_PUBLIC_SITE_URL || "https://tmgl.org"
).origin;

export function canonicalPath(value: string): string {
  const path = value.split(/[?#]/, 1)[0].replace(/\/+$/, "") || "/";
  if (path === "/en" || path === "/content/home-global") return "/";
  return path.replace(/^\/([^/]+)\/content\/home$/, "/$1");
}

export function isIndexablePath(path: string): boolean {
  return !/\/content\/(home(?:-.*)?|thanks-for-your-subscription)$/.test(path)
    && !/^\/(?:home(?:-.*)?|thanks-for-your-subscription)$/.test(path)
    && path !== "/subscription";
}

export function canonicalUrl(path: string): string {
  return `${SITE_ORIGIN}${canonicalPath(path)}`;
}

export function normalizeInternalLink(value: string): string {
  if (!value || value.startsWith("#")) return value;
  try {
    const url = new URL(value, SITE_ORIGIN);
    const cmsOrigin = process.env.WP_BASE_URL
      ? new URL(process.env.WP_BASE_URL).origin
      : undefined;
    if (url.origin !== SITE_ORIGIN && url.origin !== cmsOrigin) return value;
    // Preserve the existing CMS menu mapping for its Spanish prefix.
    return `${canonicalPath(url.pathname.replace(/^\/es\//, "/"))}${url.search}${url.hash}`;
  } catch {
    return value;
  }
}

export interface CmsPageNode { id: number; slug: string; parent: number }

// These first segments belong to Next pages, assets, aliases or API namespaces.
const fixedRoots = new Set([
  'api', '_next', 'local', 'pdfs', '404', '500', 'en', 'content', 'portal',
  'databases-and-repositories', 'dimensions', 'events', 'evidence-maps', 'featured-stories',
  'global-summit', 'journals', 'multimedia', 'news', 'recent-literature-reviews',
  'regulations-and-policies', 'subscription', 'thematic-page',
]);
export function reservedPageRoot(slug: string, regions: { slug: string }[]) {
  return slug.includes('.') || fixedRoots.has(slug) || regions.some(region => region.slug === slug);
}

export function pageAncestors<T extends CmsPageNode>(page: T, byId: Map<number, T>): T[] {
  const chain: T[] = [];
  const seen = new Set<number>();
  let current: T | undefined = page;
  while (current && !seen.has(current.id)) {
    if (!current.slug || /[/\\?#]/.test(current.slug)) return [];
    seen.add(current.id);
    chain.unshift(current);
    if (!current.parent) return chain;
    current = byId.get(current.parent);
  }
  return [];
}

export function publicPagePath(chain: CmsPageNode[], regions: { slug: string }[]) {
  if (!chain.length) return '';
  const leaf = chain[chain.length - 1].slug;
  if (chain[0].slug === 'evidence-maps') {
    if (chain.length === 1) return '/evidence-maps';
    if (chain.length === 2 && leaf === 'about') return '/evidence-maps/about';
  }
  if (leaf === 'privacy-policy-terms-and-conditions-of-use' || reservedPageRoot(chain[0].slug, regions)) {
    return '/content/' + encodeURIComponent(leaf);
  }
  return '/' + chain.map(node => encodeURIComponent(node.slug)).join('/');
}
