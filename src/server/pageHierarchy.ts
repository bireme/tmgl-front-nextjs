import type { GetServerSideProps, GetServerSidePropsContext } from 'next';
import { pageAncestors, publicPagePath, reservedPageRoot, type CmsPageNode } from '@/helpers/seo';
import { publishedPosts, publishedRegions } from './wordpress';
import { builderViewProps } from './portalPage';
import type { Post } from '@/services/types/posts.dto';

import evidenceMapsAboutPreset from '../../wordpress/tmgl-page-builder/evidence-maps-about-preset.json';

type Page = Post & CmsPageNode;
export interface GlobalContentProps {
  initialPost: Post;
  trail: { path: string; name: string }[];
  builder: ReturnType<typeof builderViewProps> | null;
}

async function pageView(page: Page, chain: Page[], regions: { slug: string }[]) {
  const isAbout = chain.length === 2 && chain[0].slug === 'evidence-maps' && page.slug === 'about';
  // JSON-only ACF installations can display the starter before rows are configured.
  const rows = page.acf?.page_components;
  const starter = isAbout && (!rows || (Array.isArray(rows) && rows.length === 0));
  const builderPage = starter ? { ...page, acf: { ...page.acf, page_components: evidenceMapsAboutPreset } } : page;
  const builder = [true, 1, '1'].includes(page.acf?.tmgl_builder_enabled) ? builderViewProps(builderPage) : null;
  const trail = chain.map((node, index) => ({
    name: node.title.rendered,
    path: publicPagePath(chain.slice(0, index + 1), regions),
  }));
  return { props: { initialPost: page, trail, builder } };
}

export async function directPage(segments: string[], regions: { slug: string }[]) {
  if (!segments.length || reservedPageRoot(segments[0], regions)) return { notFound: true as const };
  return globalPageAt(segments, regions);
}

export function evidenceMapsAboutProps() {
  return globalPageAt(['evidence-maps', 'about'], []);
}

async function globalPageAt(segments: string[], regions: { slug: string }[]) {
  const chain: Page[] = [];
  let parent = 0;
  for (const slug of segments) {
    const pages = await publishedPosts('pages', undefined, { parent, slug });
    const page = (pages as Page[]).find(item => item.parent === parent && item.slug === slug);
    if (!page) return { notFound: true as const };
    chain.push(page);
    parent = page.id;
  }
  const path = '/' + segments.map(encodeURIComponent).join('/');
  if (path !== publicPagePath(chain, regions)) return { notFound: true as const };
  return pageView(chain[chain.length - 1], chain, regions);
}

// Existing regional, country and language routes keep ownership of registered regions.
export function withGlobalPages(regional: GetServerSideProps, section?: string): GetServerSideProps {
  return async (ctx) => {
    const root = ctx.params?.region;
    if (typeof root !== 'string') return { notFound: true };
    const regions = await publishedRegions();
    if (regions.some(region => region.slug === root)) return regional(ctx);
    const { country, lang, customRoute, slug } = ctx.params || {};
    const tail = Array.isArray(customRoute) ? customRoute : (section ? [section, slug] : [country, lang])
      .filter((value): value is string => typeof value === 'string');
    return directPage([root, ...tail], regions);
  };
}

export async function legacyPage({ params, resolvedUrl }: GetServerSidePropsContext) {
  if (typeof params?.slug !== 'string') return { notFound: true as const };
  const candidates = await publishedPosts('pages', undefined, { slug: params.slug }) as Page[];
  if (!candidates.length) return { notFound: true as const };
  const page = candidates[0];
  const byId = new Map([[page.id, page]]);
  let node = page;
  while (node.parent && !byId.has(node.parent)) {
    const [ancestor] = await publishedPosts('pages', undefined, { include: node.parent }) as Page[];
    if (!ancestor || ancestor.id !== node.parent) return { notFound: true as const };
    byId.set(ancestor.id, ancestor);
    node = ancestor;
  }
  const chain = pageAncestors(page, byId);
  if (!chain.length) return { notFound: true as const };
  const regions = await publishedRegions();
  const path = publicPagePath(chain, regions);
  const [current, query] = resolvedUrl.split(/\?(.*)/);
  if (current !== path) return { redirect: { destination: path + (query ? '?' + query : ''), permanent: true as const } };
  return pageView(page, chain, regions);
}
