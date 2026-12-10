import { decode } from 'he';
import type { ContentCard } from './schema';

export function plainText(value: unknown): string {
  return typeof value === 'string' ? decode(value.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim() : '';
}

/** Shared URL policy for both API responses and editor content. */
export function safeUrl(value: unknown): string {
  return typeof value === 'string' && /^(https?:\/\/|\/(?!\/)|#)/i.test(value.trim()) ? value.trim() : '';
}

export function panelForeground(background: string): string {
  const channels = background.slice(1).match(/.{2}/g)?.map((c) => Number.parseInt(c, 16)) || [0, 0, 0];
  return channels[0] * 299 + channels[1] * 587 + channels[2] * 114 >= 128000 ? '#111111' : '#ffffff';
}

export function regionalPath(route: string, slug: string, region?: string): string {
  // Only these detail routes exist regionally in the current TMGL router.
  const prefix = region && ['featured-stories', 'dimensions', 'content'].includes(route) ? `/${encodeURIComponent(region)}` : '';
  return `${prefix}/${route}/${encodeURIComponent(slug)}`;
}

type WpItem = {
  id: number; slug: string; date?: string;
  title?: { rendered?: string }; excerpt?: { rendered?: string };
  _embedded?: {
    'wp:featuredmedia'?: Array<{ source_url?: string; media_details?: { sizes?: { medium?: { source_url?: string } } } }>;
    'wp:term'?: Array<Array<{ name?: string; taxonomy?: string }>>;
  };
};

export function wordpressCard(post: WpItem, route: string, region?: string): ContentCard {
  const media = post._embedded?.['wp:featuredmedia']?.[0];
  return {
    id: String(post.id), title: plainText(post.title?.rendered), description: plainText(post.excerpt?.rendered),
    href: regionalPath(route, post.slug, region), image: safeUrl(media?.media_details?.sizes?.medium?.source_url || media?.source_url), date: post.date || '',
    tags: (post._embedded?.['wp:term'] || []).flat().filter((term) => term.taxonomy === 'post_tag' && plainText(term.name)).map((term) => ({ name: plainText(term.name), type: 'descriptor' })),
  };
}

export type ResourceItem = { id: string; title: string; excerpt?: string; link?: string; links?: string[]; thumbnail?: string; image?: string; logo?: string; year?: string; documentType?: string; descriptors?: string[]; thematicArea?: string[] };
export function resourceCard(item: ResourceItem, route?: string): ContentCard {
  return {
    id: String(item.id), title: plainText(item.title), description: plainText(item.excerpt),
    href: route ? `/${route}/${encodeURIComponent(item.id)}` : safeUrl(item.link || item.links?.[0]),
    image: safeUrl(item.thumbnail || item.image || item.logo), date: item.year || '', label: plainText(item.documentType),
    tags: [...new Set((item.descriptors || item.thematicArea || []).map(plainText).filter(Boolean))].map((name) => ({ name, type: 'descriptor' })),
  };
}
