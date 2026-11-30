const { test } = require('node:test');
const assert = require('node:assert/strict');
const { parseStringPromise } = require('xml2js');
const { loader } = require('./helpers/load-ts.cjs');

const article = (id) => ({ title: id, link: `https://example.org/${id}`, description: id });

test('RSS service returns only articles for empty, singleton and multiple-item feeds', async () => {
  const channel = '<title>Unrelated channel title</title><link>https://example.org</link><description>Channel metadata</description>';
  const item = (id) => `<item><title>${id}</title><link>https://example.org/${id}</link><description>${id}</description></item>`;
  for (const ids of [[], ['one'], ['one', 'two']]) {
    const data = await parseStringPromise(`<rss><channel>${channel}${ids.map(item).join('')}</channel></rss>`, { explicitArray: false });
    const calls = [];
    const load = loader({
      'js-cookie': { get: () => 'en' },
      axios: { get: async (...args) => { calls.push(args); return { data }; } },
    });
    const { FetchRSSFeed } = load('src/services/rss/RssService.ts');
    const result = await FetchRSSFeed(0, 10, 1, undefined, '&q=country%3ABrazil&amp;sort=date');
    assert.deepEqual(result.map((record) => record.title), ids);
    assert.equal(calls[0][1].params.filter, '&q=country:Brazil&sort=date');
    assert.equal(data.rss.channel.title, 'Unrelated channel title');
  }
});

// Minimal hook lifecycle harness: run the production hook, including effect
// cleanup, and control network completion to reproduce navigation races.
function hookHarness() {
  const states = [];
  let cursor = 0;
  let effect;
  let pending;
  let cleanup;
  const calls = [];
  const react = {
    useState(initial) {
      const index = cursor++;
      if (!(index in states)) states[index] = initial;
      return [states[index], (value) => { states[index] = value; }];
    },
    useEffect(callback, deps) {
      if (!effect || deps.some((value, i) => value !== effect[i])) {
        pending = callback;
        effect = deps;
      }
    },
  };
  const load = loader({
    react,
    '@/services/rss/RssService': {
      FetchRSSFeed: (...args) => new Promise((resolve, reject) => calls.push({ args, resolve, reject })),
    },
  });
  const { useLiteratureReviews } = load('src/hooks/useLiteratureReviews.ts');
  return {
    calls,
    render(filter, page = '/afro/country/en') {
      cursor = 0;
      return useLiteratureReviews(filter, page);
    },
    commit() {
      if (pending) {
        cleanup?.();
        cleanup = pending();
        pending = undefined;
      }
    },
    unmount() { cleanup?.(); },
  };
}
const settle = () => new Promise((resolve) => setImmediate(resolve));

test('collection requires its strategy, returns its records, and clears on empty results or errors', async () => {
  const hook = hookHarness();
  for (const filter of [undefined, '', '   ']) {
    assert.deepEqual(hook.render(filter), []);
    hook.commit();
  }
  assert.equal(hook.calls.length, 0);
  hook.render('&q=Brazil');
  hook.commit();
  assert.deepEqual(hook.calls[0].args, [0, 10, 1, undefined, '&q=Brazil']);
  hook.calls[0].resolve([article('Brazil')]);
  await settle();
  assert.deepEqual(hook.render('&q=Brazil'), [article('Brazil')]);

  assert.deepEqual(hook.render('&q=no-results'), []);
  hook.commit();
  hook.calls[1].resolve([]);
  await settle();
  assert.deepEqual(hook.render('&q=no-results'), []);

  hook.render('&q=failure');
  hook.commit();
  hook.calls[2].reject(new Error('Upstream unavailable'));
  await settle();
  assert.deepEqual(hook.render('&q=failure'), []);
  assert.deepEqual(hook.render(undefined), []);
  hook.commit();
  assert.equal(hook.calls.length, 3);
});

test('navigation hides previous cards immediately and ignores late responses from other pages or queries', async () => {
  const hook = hookHarness();
  hook.render('&q=first', '/first');
  hook.commit();
  hook.calls[0].resolve([article('first')]);
  await settle();
  assert.equal(hook.render('&q=first', '/first').length, 1);
  // Even pages sharing a strategy cannot display each other's stored result.
  assert.deepEqual(hook.render('&q=first', '/second'), []);
  hook.commit();
  assert.deepEqual(hook.render('&q=empty', '/third'), []);
  hook.commit();
  hook.calls[2].resolve([]);
  await settle();
  hook.calls[1].resolve([article('stale')]);
  await settle();
  assert.deepEqual(hook.render('&q=empty', '/third'), []);
  hook.unmount();
});

test('carousel hides the whole block without records and Explore all preserves the exact collection strategy', () => {
  let posts = [];
  let collectionArgs;
  const navigation = [];
  const strategy = '&q=(Brazil AND "systematic review")&fq=type:review&lang=en';
  const load = loader({
    react: { useState: () => [null, () => {}] },
    '@mantine/core': { Container: 'container', Flex: 'flex', Button: 'button' },
    '@mantine/carousel': { Carousel: Object.assign(() => {}, { Slide: 'slide' }) },
    '@tabler/icons-react': {},
    '@/services/rss/RssService': {},
    '@/contexts/globalContext': {},
    '@/components/sections/topics': {},
    '@/helpers/stringhelper': { capitalizeFirstLetter: (value) => value },
    '../../../styles/components/slider.module.scss': {},
    'next/router': { useRouter: () => ({ asPath: '/americas/brazil/en', push: (value) => navigation.push(value) }) },
    '@/hooks/useLiteratureReviews': { useLiteratureReviews: (...args) => { collectionArgs = args; return posts; } },
  });
  const { TrendingCarrocel } = load('src/components/rss/slider/index.tsx');
  assert.equal(TrendingCarrocel({ rssString: strategy }), null);
  assert.deepEqual(collectionArgs, [strategy, '/americas/brazil/en']);
  posts = [article('Brazil')];
  const tree = TrendingCarrocel({ rssString: strategy });
  function explore(node) {
    if (Array.isArray(node)) {
      for (const child of node) {
        const handler = explore(child);
        if (handler) return handler;
      }
      return undefined;
    }
    if (!node || typeof node !== 'object') return undefined;
    if (node.props?.onClick) return node.props.onClick;
    return explore(node.props?.children);
  }
  explore(tree)();
  assert.deepEqual(navigation, [{ pathname: '/recent-literature-reviews', query: { filter: strategy } }]);
});
