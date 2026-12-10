import axios from 'axios';
import { sourceCatalog } from './catalog';
import { blockSchema, contextSchema, type CollectionBlock, type ContentCard, type PageContext } from './schema';
import { plainText, resourceCard, safeUrl, wordpressCard } from './adapters';
import { EvidenceMapsService } from '@/services/apiRepositories/EvidenceMapsService';
import { JournalsService } from '@/services/apiRepositories/JournalsService';
import { MultimediaService } from '@/services/apiRepositories/MultimediaService';
import { LisService } from '@/services/apiRepositories/LisService';
import { DireveService } from '@/services/apiRepositories/DireveService';
import { RegulationsAndPolicesService } from '@/services/apiRepositories/RegulationAndPolices';
import { GlobalSummitService } from '@/services/apiRepositories/GlobalSummitService';
import type { Post } from '@/services/types/posts.dto';
import type { ArticleDTO } from '@/services/types/rssFeedTypes';

export type CollectionLoader = (block: CollectionBlock, context: PageContext) => Promise<ContentCard[]>;

/** Opt-in client loader. Existing pages and API handlers are not modified. */
export const loadCollection: CollectionLoader = async (input, inputContext) => {
  const block = blockSchema.parse(input) as CollectionBlock;
  const context = contextSchema.parse(inputContext);
  const source = sourceCatalog[block.information_source];
  const count = block.acf_fc_layout === 'single_card_block' ? 1 : block.card_amount;
  const language = block.language || context.language;
  const region = block.region || context.region;
  const country = block.country || context.country;
  if (source.kind === 'wordpress') {
    const root = process.env.WP_BASE_URL?.replace(/\/$/, '');
    if (!root) throw new Error('WordPress is not configured');
    const params: Record<string, string | number | boolean> = {
      status: 'publish', _embed: true, acf_format: 'standard', per_page: count,
      lang: language, order: block.order, orderby: block.orderby,
    };
    if (block.tags.length) params.tags = block.tags.map((i) => i.id).join(',');
    if (block.categories.length) params.categories = block.categories.map((i) => i.id).join(',');
    if (block.selected_ids.length) params.include = block.selected_ids.map((i) => i.id).join(',');
    // Country context is a slug. Resolve IDs in the selected WordPress instance.
    if (country) {
      const { data: countries } = await axios.get<Array<{ id: number }>>(`${root}/${region ? `${encodeURIComponent(region)}/` : ''}wp-json/wp/v2/country`, { params: { slug: country }, timeout: 20000 });
      if (!countries.length) return [];
      params.country = countries.map((c) => c.id).join(',');
    }
    const { data } = await axios.get<Post[]>(`${root}/${region ? `${encodeURIComponent(region)}/` : ''}wp-json/wp/v2/${source.endpoint}`, { params, timeout: 20000 });
    return data.slice(0, count).map((post) => wordpressCard(post, source.route, region));
  }
  if (source.kind === 'rss') {
    const strategy = block.filter_rss || context.rssFilter || '';
    if (!strategy.trim()) throw new Error('An RSS collection strategy is required');
    const filter = new URLSearchParams(strategy.replace(/&amp;/g, '&').replace(/^&/, ''));
    // Context controls locale and bounds, even when the editor supplies a saved query.
    filter.set('lang', language); filter.set('count', String(count)); filter.set('from', '0'); filter.set('page', '1');
    const { data } = await axios.get('/api/rssfeed', { params: { lang: language, from: 0, count, page: 1, queryString: block.rss_query, filter: filter.toString() }, timeout: 20000 });
    const raw = data?.rss?.channel?.item;
    const articles: ArticleDTO[] = raw ? (Array.isArray(raw) ? raw : [raw]) : [];
    return articles.slice(0, count).map((a, index) => ({ id: String(a.guid?._ || a.link || index), title: plainText(a.title), description: plainText(a.description), href: safeUrl(a.link), label: plainText(a.source) }));
  }
  const filters = [...block.filters];
  // Repository facet labels differ from WordPress instance/country slugs.
  if (context.repositoryCountry) filters.push({ parameter: 'country', query: context.repositoryCountry });
  if (context.repositoryRegion) filters.push({ parameter: 'region', query: context.repositoryRegion });
  switch (block.information_source) {
    case 'evidence_maps': return (await new EvidenceMapsService().getResources(count, 0, filters)).data.slice(0, count).map((i) => resourceCard(i, 'evidence-maps'));
    case 'journals': return (await new JournalsService().getResources(count, 0, filters, language)).data.slice(0, count).map((i) => resourceCard(i, 'journals'));
    case 'multimedia': return (await new MultimediaService().getDefaultResources(count, 0, language, filters, true)).data.slice(0, count).map((i) => resourceCard(i));
    case 'lis': return (await new LisService().getDefaultResources(count, 0, language, filters)).data.slice(0, count).map((i) => resourceCard(i));
    case 'direve': return (await new DireveService().getDireveResources(count, 0, language, filters)).data.slice(0, count).map((i) => resourceCard(i));
    case 'regulations': return (await new RegulationsAndPolicesService().getResources(count, 0, language, filters)).data.slice(0, count).map((i) => resourceCard(i));
    case 'global_summit': return (await new GlobalSummitService().getResources(count, 0, language, filters)).data.slice(0, count).map((i) => resourceCard(i));
    default: throw new Error('Unsupported collection source');
  }
};
