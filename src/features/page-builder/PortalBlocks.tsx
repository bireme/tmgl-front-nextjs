import { useState } from 'react';
import { Anchor, Button, Container, Group, Image, Input, SimpleGrid, Stack, Text, Title } from '@mantine/core';
import { FixedRelatedVideosSection } from '@/components/videos';
import { panelForeground, safeUrl } from './adapters';
import { portalSearchUrl } from './search';
import { embeddedFrames } from './embed';
import type { PageBlock } from './schema';
import { EventsSectionFrame } from '@/components/sections/events/EventsSectionFrame';
import { Cta } from './Cta';
import styles from './page-builder.module.scss';

type Block<Name extends PageBlock['acf_fc_layout']> = Extract<PageBlock, { acf_fc_layout: Name }>;
const background = (image: string, overlay: string) => image ? `${overlay},url(${JSON.stringify(image)})` : overlay;

export function SearchHero({ block }: { block: Block<'hero'> }) {
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const links = block.search_links.length ? block.search_links : [
    { label: 'Advanced search', url: 'https://pesquisa.bvsalud.org/tmgl/advanced/?lang=en' },
    { label: 'Subject Headings', url: 'https://pesquisa.bvsalud.org/tmgl/decs-locator/?lang=en' },
  ];
  return <div className={styles.searchHero} style={{ minHeight: block.hero_height, backgroundImage: background(block.background_image || block.image, 'linear-gradient(90deg,rgba(4,30,43,.9),rgba(4,66,86,.55))') }}>
    <Container size="xl" className={styles.searchHeroInner}>
      <Title order={1}>{block.title}</Title>
      {block.description && <Text mt="md" mb="lg">{block.description}</Text>}
      <form onSubmit={(event) => {
        event.preventDefault(); setError('');
        try { window.location.assign(portalSearchUrl(block.search_url || process.env.BASE_SEARCH_URL, block.search_query, query)); }
        catch { setError('Search is temporarily unavailable. Please try again later.'); }
      }}>
        <Group wrap="nowrap" gap="sm" className={styles.searchRow}>
          <Input aria-label="Search clinical trials and publications" value={query} onChange={(event) => setQuery(event.currentTarget.value)} size="md" className={styles.searchInput} />
          <Button type="submit" size="md">Search</Button>
        </Group>
        {error && <Text role="alert" mt="sm">{error}</Text>}
        <Group gap="lg" mt="md">{links.map((link, index) => link.url && <Anchor key={index} href={link.url} c="white" underline="always">{link.label}</Anchor>)}</Group>
      </form>
      {block.ctas.length > 0 && <Group mt="lg">{block.ctas.map((cta, index) => <Cta key={index} cta={cta} color="white" />)}</Group>}
    </Container>
  </div>;
}

export function TextSection({ block }: { block: Block<'text_section'> }) {
  return <Stack gap="xl">
    {block.content && <Text className={styles.editorialText}>{block.content}</Text>}
    {block.disclaimer && <aside className={styles.disclaimer} aria-label={block.disclaimer_title || 'Disclaimer'}>
      <Title order={3} className={styles.disclaimerTitle}>{block.disclaimer_title || 'Disclaimer'}</Title>
      <Text className={styles.disclaimerBody}>{block.disclaimer}</Text>
    </aside>}
  </Stack>;
}

export function Resources({ block }: { block: Block<'resources'> }) {
  return <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }} spacing="xl">
    {block.items.map((item, index) => <a key={index} href={safeUrl(item.url) || undefined} className={styles.resourceTile}>
      {item.image && <Image src={item.image} alt="" w={100} h={100} fit="contain" />}
      <Title order={3}>{item.title}</Title>
    </a>)}
  </SimpleGrid>;
}

export function HtmlEmbed({ title, html }: { title: string; html: string }) {
  const frames = embeddedFrames(html);
  if (!frames.length) return null;
  return <Stack>{frames.map((frame, index) => <iframe key={`${frame.src}-${index}`} title={frame.title || title || 'Embedded content'} src={frame.src} height={frame.height} className={styles.html} loading="lazy" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />)}</Stack>;
}

/** Reuses the existing event banner's typography and sizing, with editorial content. */
export function EventsBanner({ block }: { block: Block<'events_banner'> }) {
  return <EventsSectionFrame image={block.background_image || '/local/png/img-events.png'} theme={block.theme} className={styles.eventsBanner} contentClassName={styles.eventsCopy}>
    <div>
      {block.eyebrow && <p className={styles.eyebrow}>{block.eyebrow}</p>}
      {block.title && <h2 className={styles.bannerTitle}>{block.title}</h2>}
      {block.description && <p className={styles.bannerQuote}>{block.description}</p>}
      <Cta cta={block.cta} variant="filled" fallbackLabel="Explore" newTab={block.open_new_tab} suffix={block.open_new_tab ? ' ↗' : ' →'} mt="lg" />
    </div>
  </EventsSectionFrame>;
}

export function RelatedVideos({ block }: { block: Block<'related_videos'> }) {
  const items = block.items.filter((i) => i.title.trim() || i.image || i.url).map((i) => ({ title: i.title, href: i.url, thumbnail: i.image }));
  const hasCta = Boolean(block.cta.label.trim() || safeUrl(block.cta.url));
  if (!items.length && !hasCta) return null;
  return <div className={styles.relatedVideos} style={{ backgroundColor: block.background_color || undefined, color: block.background_color ? panelForeground(block.background_color) : undefined }}>
    {items.length ? <FixedRelatedVideosSection title={block.title || 'Related videos'} items={items} backgroundColor={block.background_color || undefined} /> : <Container size="xl" py="xl"><Title order={2} className={styles.sectionTitle}>{block.title || 'Related videos'}</Title></Container>}
    {hasCta && <Container size="xl" pb="xl"><Cta cta={block.cta} fallbackLabel="See more" color={block.background_color ? panelForeground(block.background_color) : undefined} /></Container>}
  </div>;
}
