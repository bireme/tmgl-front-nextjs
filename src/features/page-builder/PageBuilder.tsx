import { useEffect, useId, useMemo, useRef } from 'react';
import { Alert, Anchor, Badge, Box, Button, Card, Container, Group, Image, SimpleGrid, Stack, Text, Title } from '@mantine/core';
import useSWR from 'swr';
import { parsePageComponents, type BlockIssue, type CollectionBlock, type ContentCard, type PageBlock, type PageContext } from './schema';
import { panelForeground, plainText, safeUrl } from './adapters';
import type { CollectionLoader } from './sources';
import { EventsBanner, HtmlEmbed, RelatedVideos, Resources, SearchHero, TextSection } from './PortalBlocks';
import { embeddedFrames } from './embed';
import { CollectionGrid } from './CollectionGrid';
import { Cta } from './Cta';
import { ThematicSection } from './ThematicSection';
import { GuideBlock, GuideIndex } from './GuideBlocks';
import guideStyles from './guide.module.scss';
import styles from './page-builder.module.scss';

export interface BuilderMessages {
  loading: string; error: string; empty: string; retry: string; previous: string; next: string;
}
const defaultMessages: BuilderMessages = { loading: 'Loading content…', error: 'We could not load this content.', empty: 'No content found.', retry: 'Try again', previous: 'Previous cards', next: 'Next cards' };
export const collectionKey = (block: CollectionBlock, context: PageContext) => JSON.stringify([block, context]);

export interface PageBuilderProps {
  components: unknown;
  context?: PageContext;
  /** Optional server-prepared cards, indexed with collectionKey(block, context). */
  initialCollections?: Record<string, ContentCard[]>;
  /** Allows a future SSR adapter or a host application to supply its own loader. */
  loadCollection?: CollectionLoader;
  messages?: Partial<BuilderMessages>;
  onIssues?: (issues: BlockIssue[]) => void;
}

function Cards({ cards, layout, messages, columns = 3, feedGrid = false, rss = false }: { cards: ContentCard[]; layout: 'grid' | 'carousel' | 'featured'; messages: BuilderMessages; columns?: number; feedGrid?: boolean; rss?: boolean }) {
  const scroller = useRef<HTMLDivElement>(null);
  const id = useId();
  if (layout === 'grid' && feedGrid) return <CollectionGrid cards={cards} columns={columns} />;
  const children = cards.map((card, index) => (
    <Card key={`${card.id}-${index}`} withBorder radius="md" className={styles.card}>
      {safeUrl(card.image) && <Card.Section><Image src={safeUrl(card.image)} alt="" h={190} fit="cover" /></Card.Section>}
      <Stack gap="sm" pt="sm">
        {card.label && <Badge variant="light">{card.label}</Badge>}
        <Title order={3} size="h4" lineClamp={rss ? 4 : undefined}>{safeUrl(card.href) ? <Anchor href={safeUrl(card.href)} inherit>{card.title}</Anchor> : card.title}</Title>
        {card.date && <Text size="sm" c="dimmed">{card.date.slice(0, 10)}</Text>}
        {card.description && <Text lineClamp={rss ? 4 : undefined}>{card.description}</Text>}
        {rss && safeUrl(card.href) && <Anchor href={safeUrl(card.href)} aria-label={`View resource: ${card.title}`}>View resource →</Anchor>}
      </Stack>
    </Card>
  ));
  if (layout === 'carousel') return <>
    <Group justify="flex-end" mb="sm">
      <Button variant="subtle" aria-label={messages.previous} aria-controls={id} onClick={() => scroller.current?.scrollBy({ left: -scroller.current.clientWidth, behavior: 'smooth' })}>←</Button>
      <Button variant="subtle" aria-label={messages.next} aria-controls={id} onClick={() => scroller.current?.scrollBy({ left: scroller.current.clientWidth, behavior: 'smooth' })}>→</Button>
    </Group>
    <div id={id} className={styles.carousel} ref={scroller} tabIndex={0}>{children}</div>
  </>;
  return <SimpleGrid cols={{ base: 1, sm: layout === 'featured' ? 1 : Math.min(2, columns), md: layout === 'featured' ? 1 : columns }}>{children}</SimpleGrid>;
}

function Collection({ block, context, initial, loader, messages }: { block: CollectionBlock; context: PageContext; initial?: ContentCard[]; loader?: CollectionLoader; messages: BuilderMessages }) {
  const key = collectionKey(block, context);
  const { data, error, isLoading, mutate } = useSWR(key, async () => {
    const load = loader || (await import('./sources')).loadCollection;
    return load(block, context);
  }, { fallbackData: initial, revalidateOnFocus: false, revalidateOnMount: initial === undefined, shouldRetryOnError: false });
  const count = block.acf_fc_layout === 'single_card_block' ? 1 : block.card_amount;
  const content = <Stack>
    {isLoading && !data && <Text role="status">{messages.loading}</Text>}
    {error && <Alert color="red" role="alert">{messages.error} <Button variant="subtle" onClick={() => { void mutate(); }}>{messages.retry}</Button></Alert>}
    {data && (data.length ? <Cards feedGrid rss={block.information_source === 'rss'} cards={data.slice(0, count)} columns={block.cards_columns} layout={block.acf_fc_layout === 'single_card_block' ? 'featured' : block.section_layout === 'sidebar_carousel' ? 'carousel' : block.cards_layout} messages={messages} /> : <Text role="status">{messages.empty}</Text>)}
  </Stack>;
  if (block.acf_fc_layout === 'multi_card_block' && block.section_layout === 'sidebar_carousel') return <div className={styles.sidebarCollection}>
    <Stack gap="xl" className={styles.collectionIntro}><Text>{block.description}</Text><Group><Cta cta={block.cta} color={block.background_color ? panelForeground(block.background_color) : undefined} /></Group></Stack>
    <div className={styles.collectionCards}>{content}</div>
  </div>;
  return <Stack>{content}<Group><Cta cta={block.cta} color={block.background_color ? panelForeground(block.background_color) : undefined} /></Group></Stack>;
}

/** Isolated document: editorial HTML/CSS cannot alter the host page or execute scripts. */
export function HtmlContent({ html, css = '', title, height = 500 }: { html: string; css?: string; title: string; height?: number }) {
  const csp = "default-src 'none'; img-src https: http: data:; style-src 'unsafe-inline' https:; font-src https:; base-uri 'none'; form-action 'none'";
  return <iframe title={title || 'Content'} sandbox="allow-popups allow-popups-to-escape-sandbox" referrerPolicy="no-referrer" className={styles.html} style={{ height }} srcDoc={`<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}"><style>body{font-family:system-ui;line-height:1.6;margin:0;color:#222}img{max-width:100%;height:auto}${css}</style></head><body>${html}</body></html>`} />;
}

function Video({ block }: { block: Extract<PageBlock, { acf_fc_layout: 'video' }> }) {
  const href = safeUrl(block.video_url);
  if (!href) return null;
  if (/\.(mp4|webm|ogg)(?:[?#]|$)/i.test(href)) return <video controls preload="metadata" poster={safeUrl(block.poster)} className={styles.video} aria-label={block.title}><source src={href} /><a href={href}>{block.title || 'Video'}</a></video>;
  let embed = '';
  try {
    const parsed = new URL(href);
    if (['www.youtube.com', 'youtube.com', 'youtu.be', 'www.youtube-nocookie.com'].includes(parsed.hostname)) {
      const id = parsed.hostname === 'youtu.be' ? parsed.pathname.slice(1) : parsed.searchParams.get('v') || parsed.pathname.split('/').pop();
      if (id && /^[\w-]{11}$/.test(id)) embed = `https://www.youtube-nocookie.com/embed/${id}`;
    }
    if (['vimeo.com', 'www.vimeo.com', 'player.vimeo.com'].includes(parsed.hostname)) {
      const id = parsed.pathname.split('/').pop();
      if (id && /^\d+$/.test(id)) embed = `https://player.vimeo.com/video/${id}`;
    }
  } catch { /* A local non-video URL is offered as a link. */ }
  return embed ? <iframe title={block.title || 'Video'} src={embed} className={styles.video} allow="fullscreen; picture-in-picture" allowFullScreen loading="lazy" referrerPolicy="strict-origin-when-cross-origin" /> : <Anchor href={href}>{block.title || 'Video'}</Anchor>;
}

function Infographic({ block }: { block: Extract<PageBlock, { acf_fc_layout: 'infographic' }> }) {
  return <div className={`${styles.infographic} ${styles[block.component_layout]}`}>
    <div className={styles.imageMap}>
      {block.image.url && <Image src={block.image.url} alt={block.image.alt} />}
      {block.image.url && block.hotspots.map((spot, index) => <details key={index} className={styles.hotspot} style={{ left: `clamp(1.25rem, ${spot.x}%, calc(100% - 1.25rem))`, top: `clamp(1.25rem, ${spot.y}%, calc(100% - 1.25rem))` }}>
        <summary aria-label={spot.label}>{index + 1}</summary>
        <div style={spot.x < 25 ? { left: 0, transform: 'none' } : spot.x > 75 ? { left: 'auto', right: 0, transform: 'none' } : undefined}><strong>{spot.label}</strong><p>{spot.description}</p>{spot.url && <Anchor href={spot.url}>{spot.label}</Anchor>}</div>
      </details>)}
    </div>
    {block.image.caption && <Text size="sm">{block.image.caption}</Text>}
  </div>;
}

function StaticBlock({ block, messages }: { block: PageBlock; messages: BuilderMessages }) {
  switch (block.acf_fc_layout) {
    case 'hero': return <Box className={styles.hero} style={{ backgroundImage: block.background_image ? `linear-gradient(#ffffffdd,#ffffffdd),url("${block.background_image.replace(/["\\\n\r]/g, '')}")` : undefined }}><SimpleGrid cols={{ base: 1, md: block.image ? 2 : 1 }}><Stack><Title order={1}>{block.title}</Title><Text>{block.description}</Text><Group>{block.ctas.map((cta, i) => <Cta key={i} cta={cta} />)}</Group></Stack>{block.image && <Image src={block.image} alt="" fit="contain" mah={420} />}</SimpleGrid></Box>;
    case 'feature_cards': return <Cards messages={messages} layout="grid" cards={block.items.map((i, index) => ({ id: String(index), title: i.title, description: i.description, image: i.image, href: i.url, label: i.label }))} />;
    case 'infographic': return <Infographic block={block} />;
    case 'testimonials': return <Stack><SimpleGrid cols={{ base: 1, md: 3 }}>{block.items.map((i, index) => <Card withBorder key={index}><blockquote><Text>{i.quote}</Text><footer>{i.image && <Image src={i.image} alt="" w={64} h={64} radius="xl" />}<strong>{i.author}</strong><Text size="sm">{i.role}</Text></footer></blockquote></Card>)}</SimpleGrid><Group><Cta cta={block.cta} /></Group></Stack>;
    case 'engagement_panel': return <Box p="xl" style={{ background: block.background_color, color: panelForeground(block.background_color) }}><SimpleGrid cols={{ base: 1, md: block.image ? 2 : 1 }}><Stack>{block.items.map((i, index) => <div key={index}><Title order={3}>{i.url ? <Anchor c="inherit" href={i.url}>{i.title}</Anchor> : i.title}</Title><Text>{i.description}</Text></div>)}<Group><Cta cta={block.cta} color={panelForeground(block.background_color)} /></Group></Stack>{block.image && <Image src={block.image} alt="" fit="contain" />}</SimpleGrid></Box>;
    case 'impact_data': return <SimpleGrid cols={{ base: 1, sm: 2, md: 4 }}>{block.items.map((i, index) => <Card withBorder key={index}><Text size="2rem" fw={700} c="var(--mantine-primary-color-filled)">{i.value}</Text><Title order={3} size="h4">{i.label}</Title><Text>{i.description}</Text></Card>)}</SimpleGrid>;
    case 'html_block': return <HtmlContent title={block.title} html={block.html_content} css={block.css_content} height={block.frame_height} />;
    case 'story_header': return <header><Title order={1}>{block.title}</Title><Text size="xl">{block.subtitle}</Text><Text>{block.description}</Text><Group mt="sm">{block.tags.map((t, i) => <Badge key={i}>{t.label}</Badge>)}</Group></header>;
    case 'byline': return <Text component="p" c="dimmed">{block.author}</Text>;
    case 'story_section': return <HtmlContent title={block.title || 'Story section'} html={block.content} />;
    case 'video': return <Video block={block} />;
    case 'story_image': return <figure className={styles.figure}><Image src={block.image.url} alt={block.image.alt} /><figcaption>{block.image.caption}</figcaption></figure>;
    case 'story_gallery': return <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }}>{block.images.map((i, index) => <figure key={index} className={styles.figure}><a href={i.url}><Image src={i.url} alt={i.alt} /></a><figcaption>{i.caption}</figcaption></figure>)}</SimpleGrid>;
    case 'text_section': return <TextSection block={block} />;
    case 'resources': return <Resources block={block} />;
    case 'html_embed': return embeddedFrames(block.html_content).length ? <HtmlEmbed title={block.title} html={block.html_content} /> : <HtmlContent title={block.title} html={block.html_content} />;
    default: return null;
  }
}

/** Standalone renderer: importing this module never attaches it to an existing page. */
export function PageBuilder({ components, context = {}, initialCollections, loadCollection, messages, onIssues }: PageBuilderProps) {
  const parsed = useMemo(() => parsePageComponents(components), [components]);
  const labels = { ...defaultMessages, ...messages };
  useEffect(() => { if (parsed.issues.length) onIssues?.(parsed.issues); }, [parsed.issues, onIssues]);
  const renderBlock = (block: PageBlock, index: number) => {
    const collection = block.acf_fc_layout === 'multi_card_block' || block.acf_fc_layout === 'single_card_block';
    const ownHeading = block.acf_fc_layout === 'hero' || block.acf_fc_layout === 'story_header';
    const sectionKey = `${block.acf_fc_layout}-${index}`;
    const sectionProps = { id: block.anchor || undefined, 'data-page-layout': block.acf_fc_layout };
    if (block.acf_fc_layout === 'regional_context' || block.acf_fc_layout === 'country_profiles' ||
        (block.acf_fc_layout === 'feature_cards' && block.thematic_style !== 'default')) {
      return <ThematicSection key={sectionKey} block={block} index={index} />;
    }
    switch (block.acf_fc_layout) {
      case 'guide_intro': case 'guide_steps': case 'guide_contact': case 'guide_matrix': case 'guide_resources':
        return <section key={sectionKey} {...sectionProps} className={guideStyles.block}><GuideBlock block={block} /></section>;
    }
    if (block.acf_fc_layout === 'hero' && block.hero_layout === 'compact_search') return <section key={sectionKey} {...sectionProps}><SearchHero block={block} /></section>;
    if (block.acf_fc_layout === 'events_banner') return <section key={sectionKey} {...sectionProps}><EventsBanner block={block} /></section>;
    if (block.acf_fc_layout === 'related_videos') return <section key={sectionKey} {...sectionProps}><RelatedVideos block={block} /></section>;
    const sidebar = block.acf_fc_layout === 'multi_card_block' && block.section_layout === 'sidebar_carousel';
    return <section key={sectionKey} {...sectionProps} style={collection && block.background_color ? { backgroundColor: block.background_color, color: panelForeground(block.background_color) } : undefined}>
      <Container size="xl" py="xl"><Stack gap="xl">
        {!ownHeading && (block.title || block.description) && <header>{block.title && <Title order={2} className={block.acf_fc_layout === 'text_section' ? styles.textTitle : styles.sectionTitle}>{plainText(block.title)}</Title>}{block.description && !sidebar && <Text mt="sm">{plainText(block.description)}</Text>}</header>}
        {collection ? <Collection block={block} context={context} initial={initialCollections?.[collectionKey(block, context)]} loader={loadCollection} messages={labels} /> : <StaticBlock block={block} messages={labels} />}
      </Stack></Container>
    </section>;
  };
  const output = [];
  for (let i = 0; i < parsed.components.length; i++) {
    const block = parsed.components[i];
    if (block.acf_fc_layout !== 'guide_index') {
      output.push(renderBlock(block, i));
      continue;
    }
    let end = i + 1;
    while (end < parsed.components.length && parsed.components[end].acf_fc_layout !== 'guide_index') end++;
    const following = parsed.components.slice(i + 1, end);
    output.push(<GuideIndex key={i} block={block} following={following}>
      {following.map((item, offset) => renderBlock(item, i + offset + 1))}
    </GuideIndex>);
    i = end - 1;
  }
  return <div className={styles.builder}>{output}</div>;
}
