const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loader } = require('./helpers/load-ts.cjs');

const facets = {
  language: [], scope_region: [], descriptor_filter: [], media_type_filter: [], publication_year: [],
};
const envelope = (docs, total = docs.length) => ({ data: { data: { diaServerResponse: [{
  response: { docs, numFound: total }, facet_counts: { facet_fields: facets },
}] } } });
const media = (i) => ({
  id: `multimedia.media.${i}`, title: `Media ${i}`, link: ['https://example.org/media'],
  publication_year: '2026', media_type: 'video', media_type_display: ['en^video'],
});

test('multimedia never appends a separator for absent or empty filters and preserves Summit scope', async () => {
  const calls = [];
  const load = loader({ axios: { post: async (url, params) => {
    calls.push({ url, ...params });
    // The real search index returns 112 for the malformed query, versus 558 without &.
    return envelope([], params.query.endsWith('&') ? 112 : 558);
  } } });
  const { MultimediaService } = load('src/services/apiRepositories/MultimediaService.ts');
  const service = new MultimediaService();
  for (const filters of [undefined, []]) {
    const result = await service.getMultimediaResource(750, 0, 'en', filters);
    assert.equal(result.totalFound, 558);
    assert.equal(calls.at(-1).query, 'thematic_area:"TMGL"');
    await service.getResources(750, 0, filters, 'en');
    assert.equal(calls.at(-1).query, 'thematic_area:"TMGL"');
  }
  await service.getMultimediaResource(12, 0, 'en', [], false, 'GTMSummit');
  assert.equal(calls.at(-1).query, 'thematic_area:"GTMSummit"');
  await service.getMultimediaResource(12, 0, 'en', [{ parameter: 'media_type', query: 'video' }]);
  assert.equal(calls.at(-1).query, 'thematic_area:"TMGL" AND media_type:"video"');
});

test('multimedia loads every upstream page before counting, filtering and display pagination', async () => {
  const docs = Array.from({ length: 587 }, (_, i) => media(i));
  const offsets = [];
  const load = loader({ axios: { post: async (url, params) => {
    assert.equal(url, '/api/multimedia');
    assert.equal(params.query, 'thematic_area:"TMGL"');
    offsets.push(params.start);
    return envelope(docs.slice(params.start, params.start + Math.min(params.count, 187)), docs.length);
  } } });
  const { MultimediaService } = load('src/services/apiRepositories/MultimediaService.ts');
  const service = new MultimediaService();
  const result = await service.getDefaultResources(12, 576, 'en');
  assert.deepEqual(offsets, [0, 187, 374, 561]);
  assert.equal(result.totalFound, 587);
  assert.equal(result.data.length, 11);
  assert.equal(result.hasNext, false);
  assert.deepEqual(result.documentTypeFilter, [{ type: 'video', count: 587 }]);
  assert.deepEqual(result.resourceTypeFilter, result.documentTypeFilter);
  const filtered = await service.getDefaultResources(12, 0, 'en', [{ parameter: 'title', query: 'Media 586' }]);
  assert.equal(filtered.totalFound, 1);
  assert.equal(filtered.data[0].id, 'multimedia.media.586');
});

test('only visible thumbnails are requested, with bounded concurrency and reuse across pages and filters', async () => {
  const docs = Array.from({ length: 558 }, (_, i) => ({ ...media(i), link: [`https://example.org/${i}`] }));
  let metadataCalls = 0;
  const thumbnailUrls = [];
  let active = 0;
  let peak = 0;
  const load = loader({ axios: { post: async (url, params) => {
    if (url === '/api/multimedia') {
      metadataCalls++;
      return envelope(docs);
    }
    assert.equal(url, '/api/video-thumbnail');
    thumbnailUrls.push(params.url);
    peak = Math.max(peak, ++active);
    await new Promise(resolve => setImmediate(resolve));
    active--;
    return { data: { thumbnail: `${params.url}.jpg` } };
  } } });
  const { MultimediaService } = load('src/services/apiRepositories/MultimediaService.ts');
  const service = new MultimediaService();
  const first = await service.getDefaultResources(12, 0, 'en', [], true);
  assert.equal(first.totalFound, 558);
  assert.equal(thumbnailUrls.length, 12);
  assert.equal(peak, 2);
  assert.ok(first.data.every(d => d.thumbnail === `${d.link}.jpg`));
  await service.getDefaultResources(12, 12, 'en', [], true);
  assert.equal(thumbnailUrls.length, 24);
  await service.getDefaultResources(12, 0, 'en', [], true);
  assert.equal(thumbnailUrls.length, 24);
  const filtered = await service.getDefaultResources(12, 0, 'en', [{ parameter: 'title', query: first.data[0].title }], true);
  assert.ok(filtered.data.length > 0);
  assert.equal(thumbnailUrls.length, 24);
  assert.equal(metadataCalls, 1);
});

test('PDF previews use cached generation endpoint while images load directly and duplicate URLs share work', async () => {
  const docs = [
    { ...media(0), media_type: 'Slide', link: ['https://example.org/slides.pdf'] },
    { ...media(1), media_type: 'Slide', link: ['https://example.org/slides.pdf'] },
    { ...media(2), media_type: 'Imagem fixa', link: ['https://example.org/photo.jpg'] },
  ];
  let conversions = 0;
  const load = loader({ axios: { post: async (url) => {
    if (url === '/api/multimedia') return envelope(docs);
    assert.equal(url, '/api/pdf-image');
    conversions++;
    await new Promise(resolve => setImmediate(resolve));
    return { data: { file: '/api/pdf-image?key=cached' } };
  } } });
  const { MultimediaService } = load('src/services/apiRepositories/MultimediaService.ts');
  const service = new MultimediaService();
  const result = await service.getDefaultResources(12, 0, 'en', [], true);
  assert.equal(conversions, 1);
  assert.equal(result.data[0].thumbnail, '/api/pdf-image?key=cached');
  assert.equal(result.data[1].thumbnail, '/api/pdf-image?key=cached');
  assert.equal(result.data[2].thumbnail, 'https://example.org/photo.jpg');
  await service.getDefaultResources(12, 0, 'en', [], true);
  assert.equal(conversions, 1);
});

test('failed previews fall back without losing records and retry after a short cache interval', async () => {
  const originalNow = Date.now;
  let now = originalNow();
  Date.now = () => now;
  let previews = 0;
  try {
    const load = loader({ axios: { post: async (url) => {
      if (url === '/api/multimedia') return envelope([media(0)]);
      previews++;
      if (previews === 1) throw new Error('Temporary failure');
      return { data: { thumbnail: 'https://example.org/recovered.jpg' } };
    } } });
    const { MultimediaService } = load('src/services/apiRepositories/MultimediaService.ts');
    const service = new MultimediaService();
    const first = await service.getDefaultResources(12, 0, 'en', [], true);
    assert.equal(first.totalFound, 1);
    assert.equal(first.data[0].thumbnail, '/local/jpeg/multimedia.jpg');
    await service.getDefaultResources(12, 0, 'en', [], true);
    assert.equal(previews, 1);
    now += 31_000;
    const recovered = await service.getDefaultResources(12, 0, 'en', [], true);
    assert.equal(recovered.data[0].thumbnail, 'https://example.org/recovered.jpg');
    assert.equal(previews, 2);
  } finally {
    Date.now = originalNow;
  }
});

test('metadata requests are shared, expire after one minute and can retry after failure', async () => {
  const originalNow = Date.now;
  let now = originalNow();
  Date.now = () => now;
  let calls = 0;
  try {
    const load = loader({ axios: { post: async () => {
      calls++;
      if (calls === 1) throw new Error('Offline');
      await new Promise(resolve => setImmediate(resolve));
      return envelope([media(0)]);
    } } });
    const { MultimediaService } = load('src/services/apiRepositories/MultimediaService.ts');
    const service = new MultimediaService();
    await assert.rejects(service.getDefaultResources(12, 0, 'en'), /Offline/);
    await Promise.all([
      service.getDefaultResources(12, 0, 'en'),
      service.getDefaultResources(12, 0, 'en'),
    ]);
    assert.equal(calls, 2);
    now += 61_000;
    await service.getDefaultResources(12, 0, 'en');
    assert.equal(calls, 3);
    await service.getDefaultResources(12, 0, 'pt');
    assert.equal(calls, 4);
  } finally {
    Date.now = originalNow;
  }
});
