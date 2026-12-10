const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const { loader } = require('./helpers/load-ts.cjs');
const load = loader();
const { blockSchema, parsePageComponents, contextSchema } = load('src/features/page-builder/schema.ts');
const { sourceCatalog, pageLayouts, editorialLayouts } = load('src/features/page-builder/catalog.ts');
const { safeUrl, wordpressCard, resourceCard } = load('src/features/page-builder/adapters.ts');

test('all layouts parse, preserve order/repetition, and skip invalid siblings', () => {
  const entries = [...pageLayouts, ...editorialLayouts].map((name) => ({ acf_fc_layout: name, ...(name.includes('card_block') ? { information_source: 'posts' } : {}) }));
  entries.splice(2, 0, { acf_fc_layout: 'services' });
  entries.push({ acf_fc_layout: 'hero', title: 'Second hero' });
  const result = parsePageComponents(entries);
  assert.equal(result.components.length, pageLayouts.length + editorialLayouts.length + 1);
  assert.equal(result.issues.length, 1);
  assert.equal(result.components.at(-1).title, 'Second hero');
  assert.equal(result.components[2].acf_fc_layout, 'feature_cards');
  assert.equal(blockSchema.safeParse({ acf_fc_layout: 'trilhas_de_busca' }).success, false);
});

test('ACF empty values and stale hidden settings do not break source changes', () => {
  const { components, issues } = parsePageComponents([
    { acf_fc_layout: 'multi_card_block', information_source: 'rss', tags: [{ id: 9 }], selected_ids: [{ id: 3 }], region: 'euro', order: 'asc', filters: false, filter_rss: 'q=plants' },
    { acf_fc_layout: 'infographic', image: { url: false, alt: '', caption: null }, hotspots: false },
    { acf_fc_layout: 'hero', anchor: 'same', ctas: false },
    { acf_fc_layout: 'hero', anchor: 'same' },
  ]);
  assert.equal(components.length, 4);
  assert.deepEqual(components[0].selected_ids, []);
  assert.deepEqual(components[1].hotspots, []);
  assert.equal(components[3].anchor, '');
  assert.match(issues[0].message, /Duplicate anchor/);
  assert.deepEqual(parsePageComponents(false), { components: [], issues: [] });
});

test('validation rejects unknown sources, dangerous URLs, bad coordinates and unbounded requests', () => {
  for (const patch of [{ information_source: 'arbitrary' }, { card_amount: 10000 }, { card_amount: 0 }, { orderby: 'include' }, { cta: { label: 'Bad', url: 'javascript:alert(1)' } }]) {
    assert.equal(blockSchema.safeParse({ acf_fc_layout: 'multi_card_block', information_source: 'posts', ...patch }).success, false);
  }
  assert.equal(blockSchema.safeParse({ acf_fc_layout: 'infographic', hotspots: [{ label: 'X', x: 101, y: 0 }] }).success, false);
  assert.equal(contextSchema.safeParse({ region: '../other' }).success, false);
  assert.equal(safeUrl('javascript:alert(1)'), '');
  assert.equal(safeUrl('//untrusted.test'), '');
  assert.equal(safeUrl('/news/test'), '/news/test');
});

test('cards normalize API HTML and link only to existing regional routes', () => {
  const item = { id: 42, slug: 'a story', title: { rendered: 'A &amp; B' }, excerpt: { rendered: '<p>Summary</p>' } };
  assert.equal(wordpressCard(item, 'featured-stories', 'afro').href, '/afro/featured-stories/a%20story');
  assert.equal(wordpressCard(item, 'news', 'afro').href, '/news/a%20story');
  assert.equal(wordpressCard(item, 'news').description, 'Summary');
  assert.equal(wordpressCard(item, 'news').title, 'A & B');
  assert.equal(resourceCard({ id: '1', title: '<b>Paper</b>', link: 'javascript:void(0)' }).href, '');
});

function sourceHarness() {
  const calls = [];
  const mocks = { axios: { get: async (url, options) => {
    calls.push({ type: 'http', url, options });
    if (url.endsWith('/country')) return { data: [{ id: 81 }] };
    if (url === '/api/rssfeed') return { data: { rss: { channel: { item: { title: 'Review', description: '<p>Abstract</p>', link: 'https://example.org/review' } } } } };
    return { data: [{ id: 7, slug: 'entry', title: { rendered: 'Entry' } }] };
  } } };
  for (const [path, name, method] of [
    ['EvidenceMapsService', 'EvidenceMapsService', 'getResources'], ['JournalsService', 'JournalsService', 'getResources'],
    ['MultimediaService', 'MultimediaService', 'getDefaultResources'], ['LisService', 'LisService', 'getDefaultResources'],
    ['DireveService', 'DireveService', 'getDireveResources'], ['RegulationAndPolices', 'RegulationsAndPolicesService', 'getResources'], ['GlobalSummitService', 'GlobalSummitService', 'getResources'],
  ]) mocks[`@/services/apiRepositories/${path}`] = { [name]: class { async [method](...args) { calls.push({ type: name, args }); return { data: [{ id: '1', title: 'Result', excerpt: 'Text', link: 'https://example.org' }] }; } } };
  return { calls, loadCollection: loader(mocks)('src/features/page-builder/sources.ts').loadCollection };
}

test('every catalog source resolves through a TMGL service and enforces single-card bounds', async () => {
  const previous = process.env.WP_BASE_URL;
  process.env.WP_BASE_URL = 'https://cms.example.test';
  try {
    for (const source of Object.keys(sourceCatalog)) {
      const harness = sourceHarness();
      const block = blockSchema.parse({ acf_fc_layout: 'single_card_block', information_source: source, card_amount: 20, ...(source === 'rss' ? { filter_rss: 'q=plants' } : {}) });
      const cards = await harness.loadCollection(block, { language: 'en' });
      assert.equal(cards.length, 1, source);
      const call = harness.calls[0];
      if (sourceCatalog[source].kind === 'wordpress') assert.equal(call.options.params.per_page, 1, source);
      if (sourceCatalog[source].kind === 'repository') assert.equal(call.args[0], 1, source);
    }
  } finally { if (previous === undefined) delete process.env.WP_BASE_URL; else process.env.WP_BASE_URL = previous; }
});

test('WordPress query scopes instance, country IDs, locale, filters and selected order', async () => {
  const previous = process.env.WP_BASE_URL;
  process.env.WP_BASE_URL = 'https://cms.example.test/';
  try {
    const harness = sourceHarness();
    await harness.loadCollection(blockSchema.parse({ acf_fc_layout: 'multi_card_block', information_source: 'featured_stories', selected_ids: [{ id: 7 }], tags: [{ id: 5 }], orderby: 'include' }), { region: 'afro', country: 'ghana', language: 'fr' });
    assert.match(harness.calls[0].url, /\/afro\/wp-json\/wp\/v2\/country$/);
    assert.equal(harness.calls[0].options.params.slug, 'ghana');
    assert.equal(harness.calls[1].options.params.country, '81');
    assert.equal(harness.calls[1].options.params.lang, 'fr');
    assert.equal(harness.calls[1].options.params.include, '7');
    assert.equal(harness.calls[1].options.params.tags, '5');
    assert.equal(harness.calls[1].options.params.orderby, 'include');
  } finally { if (previous === undefined) delete process.env.WP_BASE_URL; else process.env.WP_BASE_URL = previous; }
});

test('RSS honors the existing regional strategy, fixes limits, and normalizes singleton feeds', async () => {
  const { calls, loadCollection } = sourceHarness();
  const block = blockSchema.parse({ acf_fc_layout: 'multi_card_block', information_source: 'rss', card_amount: 2 });
  const cards = await loadCollection(block, { language: 'es', rssFilter: 'q=plants&amp;count=999&lang=en' });
  const params = new URLSearchParams(calls[0].options.params.filter);
  assert.equal(params.get('q'), 'plants'); assert.equal(params.get('count'), '2'); assert.equal(params.get('lang'), 'es');
  assert.equal(cards[0].description, 'Abstract');
  await assert.rejects(loadCollection(block, {}), /RSS collection strategy is required/);
});

test('repository context uses facet labels, not WordPress instance/country slugs', async () => {
  const { calls, loadCollection } = sourceHarness();
  await loadCollection(blockSchema.parse({ acf_fc_layout: 'multi_card_block', information_source: 'multimedia', filters: [{ parameter: 'year', query: '2025' }] }), { region: 'afro', country: 'ghana', language: 'fr', repositoryRegion: 'Africa', repositoryCountry: 'Ghana' });
  assert.deepEqual(calls[0].args.slice(0, 4), [3, 0, 'fr', [{ parameter: 'year', query: '2025' }, { parameter: 'country', query: 'Ghana' }, { parameter: 'region', query: 'Africa' }]]);
});

test('upstream outages propagate to the block error state instead of becoming empty results', async () => {
  const mocks = { axios: { get: async () => { throw new Error('Upstream unavailable'); } } };
  for (const name of ['EvidenceMapsService', 'JournalsService', 'MultimediaService', 'LisService', 'DireveService', 'RegulationAndPolices', 'GlobalSummitService']) mocks[`@/services/apiRepositories/${name}`] = {};
  const { loadCollection } = loader(mocks)('src/features/page-builder/sources.ts');
  await assert.rejects(loadCollection(blockSchema.parse({ acf_fc_layout: 'multi_card_block', information_source: 'rss', filter_rss: 'q=plants' }), {}), /Upstream unavailable/);
});

test('ACF plugin/import share the catalog, unique field keys, and parseable empty layouts', () => {
  const group = JSON.parse(fs.readFileSync('wordpress/tmgl-page-builder/group_tmgl_page_builder.json'));
  assert.deepEqual(JSON.parse(fs.readFileSync('wordpress/tmgl-page-builder/acf-import.json')), [group]);
  const layouts = group.fields.find((f) => f.name === 'page_components').layouts;
  assert.deepEqual(Object.values(layouts).map((l) => l.name).sort(), [...pageLayouts, ...editorialLayouts].sort());
  const keys = new Set();
  function walk(fields) { for (const f of fields) { assert.ok(!keys.has(f.key), f.key); keys.add(f.key); if (f.sub_fields) walk(f.sub_fields); } }
  walk(group.fields);
  for (const layout of Object.values(layouts)) {
    walk(layout.sub_fields);
    const source = layout.sub_fields.find((f) => f.name === 'information_source');
    if (source) assert.deepEqual(Object.keys(source.choices).sort(), Object.keys(sourceCatalog).sort());
    const empty = (fields) => Object.fromEntries(fields.map((f) => [f.name, f.default_value ?? (f.type === 'group' ? empty(f.sub_fields) : f.type === 'repeater' ? false : f.type === 'select' ? Object.keys(f.choices)[0] : '')]));
    const result = parsePageComponents([{ acf_fc_layout: layout.name, ...empty(layout.sub_fields) }]);
    assert.equal(result.components.length, 1, JSON.stringify(result.issues));
  }
});

test('renderer supports SSR with prepared cards, repeats and isolated HTML', () => {
  const React = require('react');
  const { renderToStaticMarkup } = require('react-dom/server');
  const { MantineProvider } = require('@mantine/core');
  const { PageBuilder, collectionKey } = loader({ 'next/router': { useRouter: () => ({ pathname: '/portal/example', query: {}, push() {} }) }, './page-builder.module.scss': { __esModule: true, default: new Proxy({}, { get: (_, key) => String(key) }) } })('src/features/page-builder/PageBuilder.tsx');
  const blocks = parsePageComponents([
    { acf_fc_layout: 'hero', title: 'First' },
    { acf_fc_layout: 'multi_card_block', information_source: 'posts', title: 'News' },
    { acf_fc_layout: 'html_block', html_content: '<script>parent.alert(1)</script><p>Isolated</p>' },
    { acf_fc_layout: 'hero', title: 'Last' },
  ]).components;
  const html = renderToStaticMarkup(React.createElement(MantineProvider, {}, React.createElement(PageBuilder, { components: blocks, initialCollections: { [collectionKey(blocks[1], {})]: [{ id: '1', title: 'Prepared card', description: 'Summary', href: '/news/one' }] } })));
  assert.ok(html.indexOf('First') < html.indexOf('Prepared card'));
  assert.ok(html.indexOf('Prepared card') < html.indexOf('Last'));
  assert.match(html, /href="\/news\/one"/);
  assert.match(html, /sandbox="allow-popups allow-popups-to-escape-sandbox"/);
  assert.match(html, /Content-Security-Policy/);
  assert.doesNotMatch(html, /sandbox="[^"]*allow-scripts/);
});
