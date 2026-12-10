// Standalone static preview; never starts or changes a TMGL route.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { MantineProvider } = require('@mantine/core');
const { loader } = require('../tests/helpers/load-ts.cjs');
const sass = require('sass');

async function main() {
  const load = loader({ 'next/router': { useRouter: () => ({ pathname: '/portal/example', query: {}, push() {} }) }, './page-builder.module.scss': { __esModule: true, default: new Proxy({}, { get: (_, key) => String(key) }) } });
  const { PageBuilder, collectionKey } = load('src/features/page-builder/PageBuilder.tsx');
  const { parsePageComponents } = load('src/features/page-builder/schema.ts');
  const { mantineTheme } = load('src/styles/mantine-theme.ts');
  const picture = 'https://preview.invalid/infographic.svg';
  const clinical = process.argv.includes('--clinical');
  const allBlocks = [
    { acf_fc_layout: 'hero', title: 'Traditional Medicine Global Library', description: 'Independent page composition preview', ctas: [{ label: 'Explore', url: '#impact' }] },
    { acf_fc_layout: 'feature_cards', title: 'Explore the library', items: [{ title: 'Evidence maps', description: 'Browse the current collection.', url: '/evidence-maps' }, { title: 'Featured stories', description: 'Stories from around the world.', url: '/featured-stories' }, { title: 'Resources', description: 'Find relevant publications.', url: '/databases-and-repositories' }] },
    { acf_fc_layout: 'multi_card_block', title: 'Recent publications', information_source: 'rss', cards_layout: 'carousel' },
    { acf_fc_layout: 'single_card_block', title: 'Featured story', information_source: 'featured_stories' },
    { acf_fc_layout: 'infographic', title: 'Interactive infographic', image: { url: picture, alt: 'Illustration of the library', caption: 'Keyboard accessible hotspots' }, hotspots: [{ label: 'Read more', description: 'Hotspot content', x: 50, y: 50, url: '/news' }] },
    { acf_fc_layout: 'impact_data', anchor: 'impact', title: 'Impact', items: [{ value: '120', label: 'Resources' }, { value: '6', label: 'Regions' }] },
    { acf_fc_layout: 'testimonials', title: 'Community voices', items: [{ quote: 'A useful place to discover evidence.', author: 'Example contributor', role: 'Researcher' }] },
    { acf_fc_layout: 'engagement_panel', title: 'Connect with the library', items: [{ title: 'Explore resources', description: 'Find publications and evidence.', url: '/databases-and-repositories' }], cta: { label: 'Explore', url: '/news' } },
    { acf_fc_layout: 'html_block', title: 'Isolated editorial content', html_content: '<style>body{background:#eef5fa}</style><p>Custom content</p><script>parent.document.body.dataset.compromised="yes"</script>', frame_height: 150 },
    { acf_fc_layout: 'story_header', title: 'A story from the library', subtitle: 'Evidence and practice', tags: [{ label: 'Research' }] },
    { acf_fc_layout: 'byline', author: 'TMGL editorial team' },
    { acf_fc_layout: 'story_section', title: 'Story text', content: '<p>An editorial section with <strong>rich text</strong>.</p>' },
    { acf_fc_layout: 'video', title: 'Video', video_url: 'https://www.youtube.com/watch?v=6mMdK5kwDgY' },
    { acf_fc_layout: 'story_image', image: { url: picture, alt: 'Library illustration', caption: 'Image caption' } },
    { acf_fc_layout: 'story_gallery', title: 'Gallery', images: [{ url: picture, alt: 'First illustration' }, { url: picture, alt: 'Second illustration' }] },
    ...require('./fixtures/clinical-portal.cjs')(picture).filter((b) => ['text_section','resources','html_embed','events_banner','related_videos'].includes(b.acf_fc_layout)),
  ];
  const { components, issues } = parsePageComponents(clinical ? require('./fixtures/clinical-portal.cjs')(picture) : allBlocks);
  assert.deepEqual(issues, []);
  const context = { language: 'en' };
  const initialCollections = {};
  for (const block of components) if (block.information_source) initialCollections[collectionKey(block, context)] = Array.from({ length: 6 }, (_, i) => ({ id: String(i), title: `Publication ${i + 1}`, description: 'Evidence from the current TMGL collection.', href: '/news', image: picture, tags: [{ name: 'COMPLEMENTARY THERAPIES', type: 'descriptor' }, { name: 'SYSTEMATIC REVIEW', type: 'descriptor' }] }));
  const markup = renderToStaticMarkup(React.createElement(MantineProvider, { forceColorScheme: 'light', theme: mantineTheme }, React.createElement(PageBuilder, { components, context, initialCollections })));
  const css = fs.readFileSync('node_modules/@mantine/core/styles.css', 'utf8') + ['src/styles/components/resources.module.scss','src/styles/components/video.module.scss','src/styles/components/sections.module.scss','src/features/page-builder/page-builder.module.scss'].map((file) => sass.compile(file, { logger: sass.Logger.silent }).css).join('\n');
  const output = process.argv.slice(2).find((arg) => !arg.startsWith('--')) || '/tmp';
  const prefix = clinical ? 'tmgl-clinical-portal' : 'tmgl-page-builder';
  fs.mkdirSync(output, { recursive: true });
  const html = `<!doctype html><html data-mantine-color-scheme="light"><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body style="font-family:Arial,sans-serif">${markup}</body></html>`;
  fs.writeFileSync(path.join(output, `${prefix}-preview.html`), html);
  const browser = await require('puppeteer').launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  try {
    const page = await browser.newPage();
    await page.setRequestInterception(true);
    page.on('request', (request) => {
      if (request.url() === picture) void request.respond({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="360"><rect width="900" height="360" fill="#e6f2fa"/><circle cx="450" cy="180" r="110" fill="#006cb0"/><text x="450" y="190" text-anchor="middle" font-family="sans-serif" font-size="30" fill="white">TMGL</text></svg>' });
      else if (request.url() === 'https://preview.invalid/banner.jpg') void request.respond({ contentType: 'image/png', body: fs.readFileSync('public/local/png/img-events.png') });
      else if (request.url() === 'https://preview.invalid/dashboard') void request.respond({ contentType: 'text/html', body: '<html><body style="margin:0;background:#f3f8fb;font-family:Arial;padding:32px"><h2>Clinical Trials Analytics</h2><p>Example iframe embed</p><div style="height:180px;background:linear-gradient(135deg,#eaf8fd,#007eb6);border-radius:12px"></div></body></html>' });
      else if (request.url().startsWith('about:') || request.url().startsWith('data:')) void request.continue();
      else void request.abort();
    });
    await page.setViewport({ width: 1360, height: 1000 });
    await page.setContent(html, { waitUntil: 'load' });
    if (!clinical) {
    const editorialFrame = await (await page.$('iframe[title="Isolated editorial content"]')).contentFrame();
    assert.match(await editorialFrame.$eval('body', (node) => node.textContent), /Custom content/);
    }
    assert.equal(await page.$$eval('[data-page-layout]', (nodes) => nodes.length), components.length);
    if (!clinical) {
    await page.click('summary');
    assert.equal(await page.$eval('details', (node) => node.open), true);
    await page.keyboard.press('Enter');
    assert.equal(await page.$eval('details', (node) => node.open), false);
    assert.equal(await page.$eval('body', (node) => node.dataset.compromised), undefined);
    }
    if (clinical) {
      assert.ok(await page.$('form input'));
      assert.match(await page.$eval('[data-page-layout=hero]', (node) => node.getBoundingClientRect().height.toString()), /^360$/);
      const dashboard = await page.$('iframe[title="Clinical Trials Analytics"]');
      assert.ok(dashboard);
      await dashboard.evaluate((node) => node.scrollIntoView());
      const dashboardFrame = await dashboard.contentFrame();
      await dashboardFrame.waitForSelector('h2');
      assert.match(await dashboardFrame.$eval('body', (node) => node.textContent), /Example iframe embed/);
      assert.equal(await page.$$eval('[data-page-layout=resources] a', (nodes) => nodes.length), 3);
    }
    await page.screenshot({ path: path.join(output, `${prefix}-desktop.png`), fullPage: true });
    await page.setViewport({ width: 390, height: 844 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false);
    await page.screenshot({ path: path.join(output, `${prefix}-mobile.png`), fullPage: true });
    console.log(`${components.length} layouts rendered; ${clinical ? 'compact hero, manual resources and live iframe embed' : 'hotspot mouse/keyboard and HTML sandbox'}, plus mobile overflow checks passed. Static preview and screenshots: ${output}`);
  } finally { await browser.close(); }
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
