import { z } from 'zod';
import { sourceIds, sourceCatalog } from './catalog';

const text = z.string().default('');
const url = z.string().refine((s) => !s || /^(https?:\/\/|\/(?!\/)|#)/i.test(s), 'Use an HTTP(S), local or anchor URL').default('');
const cta = z.object({ label: text, url });
const image = z.object({ url, alt: text, caption: text }).default({ url: '', alt: '', caption: '' });
const item = z.object({ title: text, description: text, image: url, url, label: text });
const color = z.string().regex(/^#[0-9a-fA-F]{6}$|^$/).default('');
const common = { anchor: z.string().regex(/^[a-zA-Z][\w-]*$|^$/).default(''), title: text, description: text };
export const contextSchema = z.object({
  region: z.string().regex(/^[a-z0-9-]+$/).optional(),
  country: z.string().optional(),
  language: z.string().regex(/^[a-z]{2,3}(?:-[A-Za-z]{2,4})?$/).default('en'),
  repositoryRegion: z.string().optional(),
  repositoryCountry: z.string().optional(),
  rssFilter: z.string().optional(),
});
export type PageContext = z.input<typeof contextSchema>;
export const collectionSchema = z.object({
  information_source: z.enum(sourceIds),
  card_amount: z.coerce.number().int().min(1).max(24).default(3),
  cards_layout: z.enum(['grid', 'carousel', 'featured']).default('grid'),
  cards_columns: z.coerce.number().int().min(1).max(4).default(3),
  section_layout: z.enum(['standard', 'sidebar_carousel']).default('standard'),
  background_color: color,
  language: z.string().regex(/^[a-z]{2,3}(?:-[A-Za-z]{2,4})?$|^$/).default(''),
  region: z.string().regex(/^[a-z0-9-]+$|^$/).default(''),
  country: text,
  tags: z.array(z.object({ id: z.coerce.number().int().positive() })).default([]),
  categories: z.array(z.object({ id: z.coerce.number().int().positive() })).default([]),
  selected_ids: z.array(z.object({ id: z.coerce.number().int().positive() })).default([]),
  order: z.enum(['asc', 'desc']).default('desc'),
  orderby: z.enum(['date', 'title', 'include']).default('date'),
  filters: z.array(z.object({ parameter: z.string().min(1).max(100), query: z.string().min(1).max(4000) })).default([]),
  rss_query: text,
  filter_rss: text,
  cta: cta.default({ label: '', url: '' }),
});

const collection = (layout: 'multi_card_block' | 'single_card_block') => z.object({ ...common, acf_fc_layout: z.literal(layout), ...collectionSchema.shape });
const links = z.array(cta).default([]);
const guideCta = cta.default({ label: '', url: '' });
const blocks = z.discriminatedUnion('acf_fc_layout', [
  z.object({ ...common, acf_fc_layout: z.literal('guide_intro'), eyebrow: text, breadcrumbs: links, cta: guideCta, aside_title: text, aside_text: text }),
  z.object({ ...common, acf_fc_layout: z.literal('guide_index'), sections: z.array(z.object({ target: text, label: text })).default([]) }),
  z.object({ ...common, acf_fc_layout: z.literal('guide_steps'), steps: z.array(z.object({ title: text, body: text })).default([]) }),
  z.object({ ...common, acf_fc_layout: z.literal('guide_contact'), panel_title: text, cta: guideCta }),
  z.object({ ...common, acf_fc_layout: z.literal('guide_matrix'), row_heading: text, columns: z.array(z.object({ label: text })).default([]), rows: z.array(z.object({ label: text, cells: z.array(z.object({ label: text, bubble: z.enum(['none','small','medium','large']).default('none') })).default([]) })).default([]), caption: text, cta: guideCta, notes_title: text, notes: z.array(z.object({ lead: text, body: text })).default([]) }),
  z.object({ ...common, acf_fc_layout: z.literal('guide_resources'), columns: z.array(z.object({ title: text, body: text, links })).default([]), closing: text }),
  z.object({ ...common, acf_fc_layout: z.literal('hero'), background_image: url, image: url, ctas: z.array(cta).default([]), hero_layout: z.enum(['standard', 'compact_search']).default('standard'), hero_height: z.coerce.number().int().min(240).max(600).default(360), search_url: url, search_query: text, search_links: z.array(cta).default([]) }),
  z.object({ ...common, acf_fc_layout: z.literal('infographic'), image, component_layout: z.enum(['image-left', 'image-right', 'full']).default('full'), hotspots: z.array(z.object({ label: z.string().min(1), description: text, url, x: z.coerce.number().min(0).max(100), y: z.coerce.number().min(0).max(100) })).default([]) }),
  z.object({ ...common, acf_fc_layout: z.literal('feature_cards'), section_label: text, thematic_style: z.enum(['default','resources','topics','countries']).default('default'), items: z.array(item).default([]) }),
  z.object({ ...common, acf_fc_layout: z.literal('regional_context'), section_label: text, aside_label: text, aside_title: text, aside_text: text, links_title: text, links }),
  z.object({ ...common, acf_fc_layout: z.literal('country_profiles'), section_label: text, profiles: z.array(z.object({
    country: text, profile_label: text, profile_title: text, summary: text,
    sections: z.array(z.object({ heading: text, body: text })).default([]),
  })).default([]) }),
  collection('multi_card_block'), collection('single_card_block'),
  z.object({ ...common, acf_fc_layout: z.literal('testimonials'), items: z.array(z.object({ quote: text, author: text, role: text, image: url })).default([]), cta: cta.default({ label: '', url: '' }) }),
  z.object({ ...common, acf_fc_layout: z.literal('engagement_panel'), items: z.array(item).default([]), image: url, background_color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#006CB0'), cta: cta.default({ label: '', url: '' }) }),
  z.object({ ...common, acf_fc_layout: z.literal('html_block'), html_content: text, css_content: text, frame_height: z.coerce.number().int().min(100).max(5000).default(500) }),
  z.object({ ...common, acf_fc_layout: z.literal('impact_data'), items: z.array(z.object({ value: text, label: text, description: text })).default([]) }),
  z.object({ ...common, acf_fc_layout: z.literal('story_header'), subtitle: text, tags: z.array(z.object({ label: text })).default([]) }),
  z.object({ ...common, acf_fc_layout: z.literal('byline'), author: text }),
  z.object({ ...common, acf_fc_layout: z.literal('story_section'), content: text }),
  z.object({ ...common, acf_fc_layout: z.literal('video'), video_url: url, poster: url }),
  z.object({ ...common, acf_fc_layout: z.literal('story_image'), image }),
  z.object({ ...common, acf_fc_layout: z.literal('story_gallery'), images: z.array(image).default([]) }),
  z.object({ ...common, acf_fc_layout: z.literal('text_section'), content: text, disclaimer: text, disclaimer_title: z.string().default('Disclaimer') }),
  z.object({ ...common, acf_fc_layout: z.literal('resources'), items: z.array(z.object({ title: text, image: url, url })).default([]) }),
  z.object({ ...common, acf_fc_layout: z.literal('html_embed'), html_content: text }),
  z.object({ ...common, acf_fc_layout: z.literal('events_banner'), background_image: url, eyebrow: text, theme: z.enum(['light', 'dark']).default('light'), cta: cta.default({ label: '', url: '' }), open_new_tab: z.boolean().default(true) }),
  z.object({ ...common, acf_fc_layout: z.literal('related_videos'), items: z.array(z.object({ title: text, url, image: url })).max(3).default([]), cta: cta.default({ label: '', url: '' }), background_color: color }),
]);

export const blockSchema = blocks.superRefine((block, ctx) => {
  if (block.acf_fc_layout !== 'multi_card_block' && block.acf_fc_layout !== 'single_card_block') return;
  const kind = sourceCatalog[block.information_source].kind;
  const reject = (field: string, active: boolean) => {
    if (active) ctx.addIssue({ code: 'custom', path: [field], message: `${field} is not supported by this source` });
  };
  reject('selected_ids', kind !== 'wordpress' && block.selected_ids.length > 0);
  reject('tags', kind !== 'wordpress' && block.tags.length > 0);
  reject('categories', kind !== 'wordpress' && block.categories.length > 0);
  reject('filters', kind !== 'repository' && block.filters.length > 0);
  reject('region', kind !== 'wordpress' && !!block.region);
  reject('country', kind !== 'wordpress' && !!block.country);
  reject('filter_rss', kind !== 'rss' && !!block.filter_rss);
  reject('rss_query', kind !== 'rss' && !!block.rss_query);
  reject('orderby', kind !== 'wordpress' && block.orderby !== 'date');
  reject('order', kind !== 'wordpress' && block.order !== 'desc');
  if (block.orderby === 'include' && !block.selected_ids.length) ctx.addIssue({ code: 'custom', path: ['orderby'], message: 'Select IDs before using selection order' });
});
export type PageBlock = z.output<typeof blockSchema>;
export type CollectionBlock = Extract<PageBlock, { acf_fc_layout: 'multi_card_block' | 'single_card_block' }>;
export interface ContentCard { id: string; title: string; description: string; href: string; image?: string; label?: string; date?: string; tags?: Array<{ name: string; type: string }> }
export interface BlockIssue { index: number; message: string }

/** ACF emits false/null for empty repeaters and optional fields. */
function normalizeAcf(value: unknown): unknown {
  if (value === false || value === null) return undefined;
  if (Array.isArray(value)) return value.map(normalizeAcf);
  if (value && typeof value === 'object') {
    const record: Record<string, unknown> = Object.fromEntries(Object.entries(value).map(([key, child]) => [key, normalizeAcf(child)]));
    if (record.acf_fc_layout === 'events_banner' && 'open_new_tab' in value) record.open_new_tab = [true, 1, '1'].includes((value as Record<string, unknown>).open_new_tab as boolean | number | string);
    // ACF keeps hidden field values when the editor changes a source selection.
    if (['multi_card_block', 'single_card_block'].includes(String(record.acf_fc_layout)) && typeof record.information_source === 'string' && record.information_source in sourceCatalog) {
      const kind = sourceCatalog[record.information_source as keyof typeof sourceCatalog].kind;
      if (kind !== 'wordpress') for (const key of ['selected_ids', 'tags', 'categories', 'region', 'country', 'order', 'orderby']) delete record[key];
      if (kind !== 'repository') delete record.filters;
      if (kind !== 'rss') { delete record.rss_query; delete record.filter_rss; }
    }
    return record;
  }
  return value;
}

/** Parse independently: an unknown or malformed block must not discard its siblings. */
export function parsePageComponents(value: unknown): { components: PageBlock[]; issues: BlockIssue[] } {
  const components: PageBlock[] = [];
  const issues: BlockIssue[] = [];
  const anchors = new Set<string>();
  if (value === undefined || value === false || value === null) return { components, issues };
  if (!Array.isArray(value)) return { components, issues: [{ index: -1, message: 'page_components must be an array' }] };
  value.forEach((entry, index) => {
    const parsed = blockSchema.safeParse(normalizeAcf(entry));
    if (parsed.success) {
      if (parsed.data.anchor && anchors.has(parsed.data.anchor)) {
        issues.push({ index, message: `Duplicate anchor: ${parsed.data.anchor}` });
        parsed.data.anchor = '';
      }
      if (parsed.data.anchor) anchors.add(parsed.data.anchor);
      components.push(parsed.data);
    }
    else issues.push({ index, message: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') });
  });
  return { components, issues };
}
