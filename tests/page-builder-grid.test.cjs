const test = require('node:test');
const assert = require('node:assert/strict');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { MantineProvider } = require('@mantine/core');
const { loader } = require('./helpers/load-ts.cjs');
const load = loader({ 'next/router': { useRouter: () => ({ pathname: '/portal/example', query: {}, push() {} }) } });
const { PageBuilder, collectionKey } = load('src/features/page-builder/PageBuilder.tsx');
const { parsePageComponents } = load('src/features/page-builder/schema.ts');
const { sourceIds } = load('src/features/page-builder/catalog.ts');
const { resourceCard, wordpressCard } = load('src/features/page-builder/adapters.ts');

function render(components, initialCollections) {
  return renderToStaticMarkup(React.createElement(MantineProvider, {}, React.createElement(PageBuilder, { components, initialCollections })));
}

test('every multicard grid source renders the real Evidence Maps feed card, tags and arrow', () => {
  const { components } = parsePageComponents(sourceIds.map((source) => ({ acf_fc_layout: 'multi_card_block', information_source: source, cards_layout: 'grid', cards_columns: 3 })));
  const initial = {};
  components.forEach((block) => {
    initial[collectionKey(block, {})] = [{ id: '1', title: `Result ${block.information_source}`, description: 'X'.repeat(210), href: `/evidence-maps/${block.information_source}`, image: 'https://example.org/map.jpg', tags: [{ name: 'COMPLEMENTARY THERAPIES', type: 'descriptor' }] }];
  });
  const html = render(components, initial);
  assert.equal((html.match(/class="[^"]*ResourceCard[^\"]*GridMode/g) || []).length, sourceIds.length);
  assert.equal((html.match(/class="buttonLink"/g) || []).length, sourceIds.length);
  assert.equal((html.match(/COMPLEMENTARY THERAPIES/g) || []).length, sourceIds.length);
  assert.equal((html.match(/X{180}\.\.\./g) || []).length, sourceIds.length);
  assert.doesNotMatch(html, /X{181}/);
  assert.doesNotMatch(html, /mantine-Card-root/);
});

test('resource adapters preserve the descriptor tags needed by the feed layout', () => {
  const map = resourceCard({ id: '1', title: 'Map', descriptors: ['YOGA', 'MEDITATION', 'YOGA', ''], image: 'https://example.org/map.jpg' }, 'evidence-maps');
  assert.deepEqual(map.tags, [{ name: 'YOGA', type: 'descriptor' }, { name: 'MEDITATION', type: 'descriptor' }]);
  assert.equal(map.href, '/evidence-maps/1');
  assert.equal(map.image, 'https://example.org/map.jpg');
  const generic = resourceCard({ id: '2', title: 'Resource', thematicArea: ['ACUPUNCTURE'] });
  assert.deepEqual(generic.tags, [{ name: 'ACUPUNCTURE', type: 'descriptor' }]);
  const post = wordpressCard({ id: 3, slug: 'story', _embedded: { 'wp:term': [[{ name: 'Research &amp; evidence', taxonomy: 'post_tag' }]] } }, 'news');
  assert.deepEqual(post.tags, [{ name: 'Research & evidence', type: 'descriptor' }]);
});

test('the grid change keeps carousel presentation and feature cards independent', () => {
  const { components } = parsePageComponents([
    { acf_fc_layout: 'multi_card_block', information_source: 'rss', cards_layout: 'carousel' },
    { acf_fc_layout: 'feature_cards', items: [{ title: 'Manual feature', url: '/news' }] },
  ]);
  const html = render(components, { [collectionKey(components[0], {})]: [{ id: '1', title: 'Carousel result', description: 'Summary', href: '/news' }] });
  assert.match(html, /class="carousel"/);
  assert.match(html, /Manual feature/);
  assert.doesNotMatch(html, /GridMode/);
});
