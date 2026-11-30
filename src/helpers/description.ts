import { decode } from "he";

export const DEFAULT_DESCRIPTION = "The WHO Traditional Medicine Global Library (TMGL) is a comprehensive digital resource for traditional medicine information, research, and evidence from around the world.";

/** CMS text can be rich HTML; metadata must contain readable plain text. */
export function descriptionText(value: unknown): string {
  if (typeof value !== "string") return "";
  return decode(value.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? value as Record<string, unknown> : {};
}

/** Optional ACF descriptions, then WP SEO metadata and summaries.
 * Regional homes expose search.subtitle; countries currently expose content.
 */
export function postDescription(value: unknown): string {
  const post = record(value);
  const acf = record(post.acf);
  const meta = record(post.meta);
  const yoast = record(post.yoast_head_json);
  const candidates = [
    acf.description, acf.subtitle, record(acf.search).subtitle,
    yoast.description, meta.description, meta._yoast_wpseo_metadesc, meta.rank_math_description,
    record(post.excerpt).rendered, post.excerpt,
    acf.content, record(post.content).rendered,
  ];
  return candidates.map(descriptionText).find(Boolean) || "";
}

export function pageDescription(props: Record<string, unknown>): string {
  return descriptionText(props.seoDescription)
    || postDescription(props.initialPost)
    || postDescription({ acf: props.initialAcf })
    || postDescription(props.initialItem)
    || DEFAULT_DESCRIPTION;
}
