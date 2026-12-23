const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { MantineProvider } = require('@mantine/core');
const { loader } = require('./helpers/load-ts.cjs');
const load = loader({ 'next/router': { useRouter: () => ({ pathname: '/portal/example', query: {}, push() {} }) } });
const { blockSchema, parsePageComponents } = load('src/features/page-builder/schema.ts');
const { embeddedFrames } = load('src/features/page-builder/embed.ts');
const { portalSearchUrl } = load('src/features/page-builder/search.ts');
const { PageBuilder, collectionKey } = load('src/features/page-builder/PageBuilder.tsx');

function render(components, initialCollections = {}) {
  return renderToStaticMarkup(React.createElement(MantineProvider, {}, React.createElement(PageBuilder, { components, initialCollections })));
}

test('CTA labels remain visible without a URL in every layout that supports CTAs', () => {
  const cta = { label: 'Visible without a destination', url: '' };
  const blocks = [
    { acf_fc_layout: 'hero', ctas: [cta] },
    { acf_fc_layout: 'hero', hero_layout: 'compact_search', ctas: [cta] },
    { acf_fc_layout: 'multi_card_block', information_source: 'posts', cta },
    { acf_fc_layout: 'multi_card_block', information_source: 'posts', section_layout: 'sidebar_carousel', cta },
    { acf_fc_layout: 'single_card_block', information_source: 'posts', cta },
    { acf_fc_layout: 'testimonials', cta },
    { acf_fc_layout: 'engagement_panel', cta },
    { acf_fc_layout: 'events_banner', cta },
    { acf_fc_layout: 'related_videos', items: [{ title: 'A video', url: 'https://example.org/video' }], cta },
    { acf_fc_layout: 'related_videos', items: [], cta },
  ];
  for (const block of blocks) {
    const html = render([block]);
    assert.match(html, /<button[^>]*aria-disabled="true"[^>]*>[\s\S]*?Visible without a destination/, block.acf_fc_layout);
    assert.doesNotMatch(html, /href="#"|href=""/, block.acf_fc_layout);
  }
});

test('CTAs with destinations retain navigation and completely empty CTAs stay hidden', () => {
  const { Cta } = load('src/features/page-builder/Cta.tsx');
  const renderCta = (props) => renderToStaticMarkup(React.createElement(MantineProvider, {}, React.createElement(Cta, props)));
  const linked = renderCta({ cta: { label: 'Go to site', url: 'https://example.org' }, newTab: true });
  assert.match(linked, /href="https:\/\/example.org"/);
  assert.match(linked, /target="_blank"/);
  assert.doesNotMatch(linked, /aria-disabled/);
  const empty = renderCta({ cta: { label: '', url: '' }, fallbackLabel: 'Explore' });
  assert.doesNotMatch(empty, /Explore|<button|<a /);
});

test('compact hero exposes the configured image, smaller height, search and links below the form', () => {
  const html = render([{ acf_fc_layout: 'hero', hero_layout: 'compact_search', title: 'Clinical Trials Portal', description: 'Search registered trials', background_image: 'https://example.org/hero.jpg', hero_height: 320, search_links: [{ label: 'Advanced trial search', url: 'https://example.org/advanced' }] }]);
  assert.match(html, /min-height:320px/);
  assert.match(html, /hero\.jpg/);
  assert.match(html, /<h1[^>]*>Clinical Trials Portal/);
  assert.ok(html.indexOf('type="submit"') < html.indexOf('Advanced trial search'));
  const url = new URL(portalSearchUrl('https://example.org/search?lang=en&q=collection%3ATMGL', 'type:trial', 'acupuncture & yoga'));
  assert.equal(url.searchParams.get('q'), '(collection:TMGL) AND (type:trial) AND (acupuncture & yoga)');
  assert.equal(url.searchParams.get('lang'), 'en');
  assert.throws(() => portalSearchUrl('javascript:alert(1)', '', 'trial'));
});

test('About is native text with paragraphs and an optional disclaimer directly below it', () => {
  const block = { acf_fc_layout: 'text_section', title: 'About the portal', content: 'First paragraph.\n\nSecond paragraph.' };
  assert.doesNotMatch(render([block]), /<aside/);
  const html = render([{ ...block, disclaimer: 'Editorial disclaimer' }]);
  assert.match(html, /First paragraph\.\n\nSecond paragraph\./);
  assert.ok(html.indexOf('Second paragraph') < html.indexOf('<aside'));
  assert.match(html, /Editorial disclaimer/);
  assert.doesNotMatch(html, /<iframe/);
});

test('sidebar multicard has its own background and renders text left/carousel right with independent sources', () => {
  const blocks = parsePageComponents([
    { acf_fc_layout: 'multi_card_block', title: 'Recent Clinical Trials', description: 'Latest trials from the collection.', information_source: 'rss', section_layout: 'sidebar_carousel', background_color: '#eaf8fd', cta: { label: 'Explore more', url: '/recent-literature-reviews' } },
    { acf_fc_layout: 'multi_card_block', title: 'Evidence maps', description: 'Evidence map subtitle.', information_source: 'evidence_maps' },
  ]).components;
  const initial = {};
  blocks.forEach((block, i) => { initial[collectionKey(block, {})] = [{ id: String(i), title: i ? 'Map result' : 'Trial result', href: '/news', description: 'Abstract' }]; });
  const html = render(blocks, initial);
  assert.match(html, /background-color:#eaf8fd/);
  assert.match(html, /class="sidebarCollection"/);
  assert.match(html, /class="carousel"/);
  assert.ok(html.indexOf('Latest trials') < html.indexOf('Trial result'));
  assert.match(html, /Evidence map subtitle/);
  assert.match(html, /Map result/);
});

test('RSS carousel limits long text and offers a direct resource link', () => {
  const block = parsePageComponents([{ acf_fc_layout: 'multi_card_block', information_source: 'rss', section_layout: 'sidebar_carousel' }]).components[0];
  const initial = { [collectionKey(block, {})]: [{ id: '1', title: 'Clinical trial', description: 'A long abstract', href: 'https://search.tmgl.org/tmgl/resource/en/example' }] };
  const html = render([block], initial);
  assert.match(html, /--title-line-clamp:4/);
  assert.match(html, /--text-line-clamp:4/);
  assert.match(html, /href="https:\/\/search\.tmgl\.org\/tmgl\/resource\/en\/example"[^>]*aria-label="View resource: Clinical trial"[^>]*>View resource/);
});

test('resources and curated videos preserve manual order and the existing featured/side video presentation', () => {
  const resources = render([{ acf_fc_layout: 'resources', title: 'Resources', items: [{ title: 'Publications', image: 'https://example.org/icon.png', url: '/publications' }, { title: 'Multimedia', url: '/multimedia' }] }]);
  assert.match(resources, /href="\/publications"/);
  assert.ok(resources.indexOf('Publications') < resources.indexOf('Multimedia'));
  const videos = render([{ acf_fc_layout: 'related_videos', title: 'Related videos', items: [{ title: 'Main video', url: 'https://example.org/video1', image: 'https://example.org/thumb.png' }, { title: 'Side video', url: 'https://example.org/video2' }], cta: { label: 'See more', url: '/multimedia' } }]);
  assert.match(videos, /MainVideo/); assert.match(videos, /SideVideos/);
  assert.match(videos, /Main video/); assert.match(videos, /Side video/);
  assert.match(videos, /See more/);
  assert.doesNotMatch(render([{ acf_fc_layout: 'related_videos', title: 'Empty video collection', items: [] }]), /Empty video collection/);
  assert.equal(blockSchema.safeParse({ acf_fc_layout: 'related_videos', items: Array.from({ length: 4 }, () => ({})) }).success, false);
});

test('curated videos stay visible with title or image even without their destination URLs', () => {
  const html = render([{ acf_fc_layout: 'related_videos', title: 'Related videos', items: [
    { title: 'Video without URL', image: 'https://example.org/video.jpg', url: '' },
    { title: 'Title-only video', url: '' },
    { title: '', image: 'https://example.org/second.jpg', url: '' },
  ] }]);
  assert.match(html, /Video without URL/);
  assert.match(html, /Title-only video/);
  assert.match(html, /video\.jpg/);
  assert.match(html, /second\.jpg/);
  assert.equal((html.match(/<a[^>]*aria-disabled="true"/g) || []).length, 3);
  assert.doesNotMatch(html, /href=""|href="#"|target="_blank"/);
  assert.doesNotMatch(render([{ acf_fc_layout: 'related_videos', title: 'Empty row', items: [{}] }]), /Empty row/);
});

test('event-style banner exposes an external CTA, and ACF false keeps same-tab navigation', () => {
  const block = { acf_fc_layout: 'events_banner', title: 'Strategy', description: 'A statement from the editorial team.', background_image: 'https://example.org/banner.jpg', cta: { label: 'Go to ICTRP', url: 'https://example.org/registry' } };
  assert.match(render([block]), /target="_blank"/);
  assert.doesNotMatch(render([{ ...block, open_new_tab: false }]), /target="_blank"/);
  assert.match(render([block]), /EventsSection/);
});

test('event banners share the event section frame, with the light quotation skin and a fallback image', () => {
  const html = render([{ acf_fc_layout: 'events_banner', eyebrow: 'Editorial heading', title: 'A quotation', theme: 'light' }]);
  assert.match(html, /data-event-theme="light"/);
  assert.match(html, /img-events\.png/);
  assert.match(html, /EventsContent eventsCopy/);
  assert.match(html, /class="eyebrow"/);
  assert.match(html, /class="bannerTitle"/);
  const { EventsSectionFrame } = load('src/components/sections/events/EventsSectionFrame.tsx');
  const original = renderToStaticMarkup(React.createElement(MantineProvider, {}, React.createElement(EventsSectionFrame, { image: 'https://example.org/event.jpg' }, React.createElement('h2', {}, 'Event title'))));
  assert.match(original, /data-event-theme="dark"/);
  assert.match(original, /event\.jpg/);
  assert.match(original, /EventsSection/);
  assert.doesNotMatch(original, /eventsBanner/);
});

test('analytics HTML turns iframe markup into a functioning embed without executing pasted scripts', () => {
  const raw = '<iframe src="https://example.org/dashboard?a=1&amp;b=2" height="1050" title="Analysis" onload="alert(1)"></iframe><script>parent.alert(1)</script>';
  assert.deepEqual(embeddedFrames(raw), [{ src: 'https://example.org/dashboard?a=1&b=2', height: 1050, title: 'Analysis' }]);
  assert.deepEqual(embeddedFrames('<iframe src="javascript:alert(1)"></iframe>'), []);
  const html = render([{ acf_fc_layout: 'html_embed', title: 'Clinical Trials Analytics', html_content: raw }]);
  assert.match(html, /src="https:\/\/example.org\/dashboard\?a=1&amp;b=2"/);
  assert.match(html, /height="1050"/);
  assert.doesNotMatch(html, /onload=|parent.alert|allow-scripts/);
  assert.match(render([{ acf_fc_layout: 'html_embed', html_content: '<p>Plain editorial HTML</p>' }]), /srcDoc=/i);
});

test('the import exposes the requested layouts/options and only title plus HTML for analytics', () => {
  const imported = JSON.parse(fs.readFileSync('wordpress/tmgl-page-builder/tmgl-acf-page-builder.json'));
  assert.deepEqual(imported, JSON.parse(fs.readFileSync('wordpress/tmgl-page-builder/acf-import.json')));
  const layouts = Object.values(imported[0].fields.find((f) => f.name === 'page_components').layouts);
  const fields = (name) => layouts.find((l) => l.name === name).sub_fields;
  assert.equal(layouts.length, 28);
  assert.deepEqual(fields('html_embed').map((f) => f.name), ['title', 'html_content']);
  assert.ok(fields('hero').some((f) => f.name === 'search_links'));
  assert.ok(fields('multi_card_block').some((f) => f.name === 'background_color'));
  assert.ok(fields('multi_card_block').some((f) => f.name === 'section_layout'));
});

test('the About preset renders its table, ordered steps and only navigable section links', () => {
  const rows = require('../wordpress/tmgl-page-builder/evidence-maps-about-preset.json');
  assert.deepEqual(parsePageComponents(rows).issues, []);
  const html = render(rows);
  const index = html.match(/<nav[^>]*aria-label="On this page"[^>]*>(.*?)<\/nav>/s)[1];
  const targets = [...index.matchAll(/href="#([^"]+)"/g)].map(match => match[1]);
  assert.equal(targets.length, 5);
  for (const target of targets) assert.ok(html.includes(`id="${target}"`));
  assert.match(html, /<table>/);
  assert.match(html, /Publication and dissemination/);
  assert.doesNotMatch(html, /href="#"|href=""/);
  const edited = render([{ acf_fc_layout: 'guide_index', sections: [{ target: 'removed', label: 'Deleted' }] },
    { acf_fc_layout: 'guide_contact', anchor: 'contact', cta: { label: 'Contact', url: '/form' } }]);
  assert.doesNotMatch(edited, /Deleted/);
  assert.match(edited, /href="\/form"/);
});

test('PIACI layouts use the keys from the editorial export and survive empty ACF fields', () => {
  const context = { acf_fc_layout: 'regional_context', title: 'Quem são os PIACI?', aside_title: 'Não contato',
    links: [{ label: 'Recursos', url: '#recursos' }] };
  const countries = { acf_fc_layout: 'country_profiles', title: 'Informações por país', anchor: 'fichas',
    profiles: [{ country: 'Peru', sections: [{ heading: 'Identificação', body: 'Texto editorial' }] },
      { country: 'Colômbia', sections: false }] };
  const cards = ['topics', 'resources', 'countries'].map(thematic_style => ({
    acf_fc_layout: 'feature_cards', thematic_style, items: [{ title: 'Peru', image: '/map.png', url: '/piaci/peru' }],
  }));
  const rows = [context, countries, ...cards];
  assert.deepEqual(parsePageComponents(rows).issues, []);
  const html = render(rows);
  for (const text of ['Quem são os PIACI?', 'Não contato', 'Informações por país', 'Colômbia', 'Texto editorial', 'href="#fichas-peru"', '/piaci/peru', '/map.png', '>01<']) assert.ok(html.includes(text), text);
});
