const test = require('node:test');
const assert = require('node:assert/strict');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { loader } = require('./helpers/load-ts.cjs');

function fixture(overrides = {}) {
  return { id: 12, status: 'publish', title: { rendered: 'Research &amp; practice' }, lang: 'en', acf: { tmgl_builder_enabled: true, page_components: [{ acf_fc_layout: 'hero', title: 'First block', description: 'Portal description' }, { acf_fc_layout: 'impact_data', title: 'Last block', items: [] }] }, ...overrides };
}

function serverHarness(posts = [fixture()]) {
  const calls = [];
  const load = loader({ './wordpress': { publishedPosts: async (...args) => { calls.push(args); if (posts instanceof Error) throw posts; return posts; } } });
  return { calls, handler: load('src/server/portalPage.ts').portalPageProps };
}
const request = (slug = 'example') => ({ params: { slug }, resolvedUrl: `/portal/${slug}` });

test('portal loads only a published enabled page from the global instance and preserves ACF order', async () => {
  const { handler, calls } = serverHarness();
  const { props } = await handler({ ...request(), params: { slug: 'example', region: 'afro' } });
  assert.deepEqual(calls, [['portal', undefined, { slug: 'example' }]]);
  assert.equal(props.title, 'Research & practice');
  assert.equal(props.seoDescription, 'Portal description');
  assert.deepEqual(props.components.map((block) => block.acf_fc_layout), ['hero', 'impact_data']);
  assert.deepEqual(JSON.parse(JSON.stringify(props)), props);
  const post = fixture();
  post.acf.page_components.reverse();
  const reordered = await serverHarness([post]).handler(request());
  assert.deepEqual(reordered.props.components.map((block) => block.acf_fc_layout), ['impact_data', 'hero']);
});

test('portal supports legacy Pages and only falls back for an empty or unregistered portal endpoint', async () => {
  for (const missingEndpoint of [false, true]) {
    const calls = [];
    const load = loader({ './wordpress': { publishedPosts: async (kind, region, filters) => {
      calls.push([kind, region, filters]);
      if (kind === 'portal') {
        if (missingEndpoint) throw { isAxiosError: true, response: { status: 404, data: { code: 'rest_no_route' } } };
        return [];
      }
      return [fixture()];
    } } });
    assert.ok((await load('src/server/portalPage.ts').portalPageProps(request())).props);
    assert.deepEqual(calls.map((c) => c[0]), ['portal', 'pages']);
  }
});

test('missing, disabled, unpublished and malformed slug requests are 404s', async () => {
  for (const posts of [[], [fixture({ status: 'draft' })], [fixture({ acf: {} })], [fixture({ acf: { tmgl_builder_enabled: false } })], [fixture({ acf: { tmgl_builder_enabled: 'false' } })]]) {
    assert.deepEqual(await serverHarness(posts).handler(request()), { notFound: true });
  }
  for (const slug of [undefined, [], '', '../secret', 'one/two', 'a b']) {
    const { handler, calls } = serverHarness();
    assert.deepEqual(await handler(request(slug === undefined ? [] : slug)), { notFound: true });
    assert.equal(calls.length, 0);
  }
  for (const enabled of [true, 1, '1']) {
    const post = fixture(); post.acf.tmgl_builder_enabled = enabled;
    assert.ok((await serverHarness([post]).handler(request())).props);
  }
});

test('canonical redirects do not query the CMS and outages remain server failures', async () => {
  const { handler, calls } = serverHarness();
  assert.deepEqual(await handler({ ...request(), resolvedUrl: '/portal/example/?tracking=1' }), { redirect: { destination: '/portal/example', permanent: true } });
  assert.equal(calls.length, 0);
  await assert.rejects(serverHarness(new Error('CMS unavailable')).handler(request()), /CMS unavailable/);
});

test('empty compositions are supported and invalid locale falls back to global English', async () => {
  const result = await serverHarness([fixture({ lang: '../invalid', acf: { tmgl_builder_enabled: true, page_components: false } })]).handler(request());
  assert.deepEqual(result.props.components, []);
  assert.equal(result.props.language, 'en');
});

test('portal resets prior region/country state and supplies only global RSS/locale context', () => {
  const calls = [];
  const load = loader({
    react: { useContext: () => ({ setRegionName: (value) => calls.push(['region', value]), setCountryName: (value) => calls.push(['country', value]), globalConfig: { acf: { filter_rss: 'q=global-strategy' } } }), useEffect: (effect) => effect(), useMemo: (create) => create() },
    '@/contexts/globalContext': { GlobalContext: {} },
    '@/features/page-builder': { PageBuilder: () => null },
  });
  const { default: PortalPage } = load('src/pages/portal/[slug].tsx');
  const components = fixture().acf.page_components;
  const tree = PortalPage({ title: 'Portal', language: 'fr', components });
  assert.deepEqual(calls, [['region', ''], ['country', '']]);
  const builder = tree.props.children[1];
  assert.deepEqual(builder.props.context, { language: 'fr', rssFilter: 'q=global-strategy' });
  assert.equal(builder.props.components, components);
});

test('portal renders its ordered blocks inside exactly one global header/main/footer shell', () => {
  const globalContext = loader()('src/contexts/globalContext.tsx');
  const load = loader({
    '@/contexts/globalContext': globalContext,
    './page-builder.module.scss': { __esModule: true, default: new Proxy({}, { get: (_, key) => String(key) }) },
    'next/head': ({ children }) => React.createElement(React.Fragment, null, children),
    'next/router': { useRouter: () => ({ pathname: '/portal/[slug]', asPath: '/portal/example' }) },
    '@mantine/core/styles.css': {}, '@mantine/dates/styles.css': {}, '@mantine/carousel/styles.css': {}, '../styles/custom-global.scss': {},
    '@/components/layout/header': { HeaderLayout: () => React.createElement('header', { 'data-global-header': true }, 'Global header') },
    '@/components/layout/footer': { FooterLayout: () => React.createElement('footer', { 'data-global-footer': true }, 'Global footer') },
    '@/contexts/GlobalConfigLoader': { GlobalConfigLoader: () => null },
    '@/components/gpt': { GptWidget: () => null },
    '@/components/layout/skip-link': { SkipLink: () => null },
    '@styles/mantine-theme': { mantineTheme: {} },
    '@/features/page-builder': { PageBuilder: (props) => React.createElement(builder.PageBuilder, props) },
  });
  const builder = load('src/features/page-builder/PageBuilder.tsx');
  const { default: PortalPage } = load('src/pages/portal/[slug].tsx');
  const { default: App } = load('src/pages/_app.tsx');
  const html = renderToStaticMarkup(React.createElement(App, { Component: PortalPage, pageProps: { title: 'Portal', language: 'en', components: fixture().acf.page_components, seoDescription: 'Portal description' } }));
  assert.equal((html.match(/data-global-header="true"/g) || []).length, 1);
  assert.equal((html.match(/data-global-footer="true"/g) || []).length, 1);
  assert.equal((html.match(/<main /g) || []).length, 1);
  assert.ok(html.indexOf('Global header') < html.indexOf('First block'));
  assert.ok(html.indexOf('First block') < html.indexOf('Last block'));
  assert.ok(html.indexOf('Last block') < html.indexOf('Global footer'));
  assert.match(html, /content="Portal description"/);
});
