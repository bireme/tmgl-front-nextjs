import type { GetServerSideProps } from 'next';
import axios from 'axios';
import { descriptionText, postDescription } from '@/helpers/description';
import { canonicalPath } from '@/helpers/seo';
import { contextSchema, parsePageComponents, type PageBlock } from '@/features/page-builder/schema';
import { plainText } from '@/features/page-builder/adapters';
import { publishedPosts } from './wordpress';

export interface PortalPageProps {
  title: string;
  language: string;
  components: PageBlock[];
  seoDescription: string;
}

/** The portal namespace always reads the global WordPress instance. */
export const portalPageProps: GetServerSideProps<PortalPageProps> = async ({ params, resolvedUrl }) => {
  const slug = params?.slug;
  if (typeof slug !== 'string' || !slug || slug.length > 200 || /[\s/\\?#\u0000-\u001f]/u.test(slug)) return { notFound: true };
  const path = resolvedUrl.split('?')[0];
  if (canonicalPath(path) !== path) return { redirect: { destination: canonicalPath(path), permanent: true } };

  const portals = await publishedPosts('portal', undefined, { slug }).catch((error) => {
    // Older installations may have only Pages; outages must not become false 404s.
    if (axios.isAxiosError(error) && error.response?.status === 404 && error.response.data?.code === 'rest_no_route') return [];
    throw error;
  });
  const posts = portals.length ? portals : await publishedPosts('pages', undefined, { slug });
  const post = posts[0];
  // Preparing a page elsewhere must not expose it in the new namespace by accident.
  if (!post || post.status !== 'publish' || ![true, 1, '1'].includes(post.acf?.tmgl_builder_enabled)) return { notFound: true };
  return { props: builderViewProps(post) };
};

export function builderViewProps(post: Awaited<ReturnType<typeof publishedPosts>>[number]): PortalPageProps {
  const { components, issues } = parsePageComponents(post.acf?.page_components);
  if (issues.length) console.warn(`[portal] Page ${post.id} has invalid components`, issues);
  const locale = contextSchema.safeParse({ language: post.lang || 'en' });
  return {
      title: plainText(post.title?.rendered),
      language: locale.success ? locale.data.language : 'en',
      components,
      seoDescription: postDescription(post) || components.map((block) => descriptionText(block.description)).find(Boolean) || '',
  };
}
