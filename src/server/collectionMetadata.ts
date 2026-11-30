import type { GetServerSideProps } from "next";
import { descriptionText, postDescription } from "@/helpers/description";
import { publishedPosts, wordpressApi } from "@/server/wordpress";

export const collectionDescriptionFields = {
  "databases-and-repositories": "database_repositories_descriptions",
  "evidence-maps": "evidence_maps_description",
  "journals": "journals_description",
  "multimedia": "multimedia_description",
  "regulations-and-policies": "legislations_description",
  "recent-literature-reviews": "trending_description",
  "thematic-page": "thematic_page_description",
  "featured-stories": "stories_description",
  "news": "news_description",
  "events": "events_description",
  "global-summit": "who_tm_global_summit_description",
  "dimensions": "dimensions_description",
} as const;

export async function collectionDescription(slug: keyof typeof collectionDescriptionFields): Promise<string> {
  const { data } = await wordpressApi().get("../../acf/v3/options/options");
  const description = descriptionText(data?.acf?.[collectionDescriptionFields[slug]]);
  if (description) return description;
  const posts = await publishedPosts("pages", undefined, { slug });
  return postDescription(posts[0]);
}

export function collectionPageProps(slug: keyof typeof collectionDescriptionFields): GetServerSideProps {
  return async () => ({ props: { seoDescription: await collectionDescription(slug) } });
}
