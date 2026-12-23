const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loader } = require('./helpers/load-ts.cjs');
const fs = require('node:fs');

const pages = [[1, 0, 'guides'], [2, 1, 'team'], [3, 0, 'research'], [4, 3, 'team'],
  [5, 2, 'people'], [6, 0, 'news']].map(([id, parent, slug]) => ({
  id, parent, slug, title: { rendered: slug }, acf: {},
}));
const regions = [{ slug: 'afro' }];
const load = loader({ './wordpress': {
  publishedRegions: async () => regions,
  publishedPosts: async (_, region, filters) => {
    assert.equal(region, undefined);
    return pages.filter(p => Object.entries(filters).every(([key, v]) => p[key === 'include' ? 'id' : key] === v));
  },
} });
const { directPage, legacyPage, withGlobalPages } = load('src/server/pageHierarchy.ts');
test('one slug and nested pages resolve by parent, including identical child slugs', async () => {
  for (const [path, id] of [['guides', 1], ['guides/team', 2], ['research/team', 4], ['guides/team/people', 5]]) {
    const { props } = await directPage(path.split('/'), regions);
    assert.equal(props.initialPost.id, id);
    assert.equal(props.trail.at(-1).path, '/' + path);
  }
  for (const path of ['team', 'research/people', 'guides/team/missing']) {
    assert.deepEqual(await directPage(path.split('/'), regions), { notFound: true });
  }
});
test('regional country/language routes and fixed namespaces retain precedence', async () => {
  const regional = { props: { regional: true } };
  assert.deepEqual(await withGlobalPages(async () => regional)({ params: { region: 'afro', country: 'test', lang: 'en' } }), regional);
  const { reservedPageRoot } = load('src/helpers/seo.ts');
  for (const name of fs.readdirSync('src/pages')) {
    if (name.startsWith('_') || name.startsWith('[') || name === 'index.tsx') continue;
    assert.ok(reservedPageRoot(name.replace(/\.tsx$/, ''), regions), name);
  }
});
test('a global child may share the name of a regional collection', async () => {
  pages.push({ id: 7, parent: 1, slug: 'featured-stories', title: { rendered: 'Stories' }, acf: {} });
  const route = withGlobalPages(async () => assert.fail('not a region'), 'featured-stories');
  assert.equal((await route({ params: { region: 'guides' } })).props.initialPost.id, 7);
});
test('legacy URLs redirect with query parameters, and conflicting pages retain their legacy URLs', async () => {
  assert.deepEqual(await legacyPage({ params: { slug: 'people' }, resolvedUrl: '/content/people?lang=pt' }),
    { redirect: { destination: '/guides/team/people?lang=pt', permanent: true } });
  assert.equal((await legacyPage({ params: { slug: 'news' }, resolvedUrl: '/content/news' })).props.initialPost.id, 6);
});

test('Evidence Maps owns the listing and serves only its published About child at the fixed URL', async () => {
  const { evidenceMapsAboutProps } = load('src/server/pageHierarchy.ts');
  pages.push({ id: 80, parent: 0, slug: 'evidence-maps', title: { rendered: 'Evidence Maps' }, acf: {} },
    { id: 81, parent: 1, slug: 'about', title: { rendered: 'Other about' }, acf: {} });
  assert.deepEqual(await evidenceMapsAboutProps(), { notFound: true });
  pages.push({ id: 82, parent: 80, slug: 'about', title: { rendered: 'About' }, acf: {} });
  const { props } = await evidenceMapsAboutProps();
  assert.equal(props.initialPost.id, 82);
  assert.deepEqual(props.trail.map(node => node.path), ['/evidence-maps', '/evidence-maps/about']);
  const { publicPagePath } = load('src/helpers/seo.ts');
  assert.equal(publicPagePath([pages.find(p => p.id === 80), { slug: '123' }], regions), '/content/123');
});
