const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loader } = require('./helpers/load-ts.cjs');

const emptyFacets = {
  publication_country: [], publication_type: [], descriptor_filter: [], publication_year: [],
  scope_region: [], thematic_area_display: [], media_type_filter: [],
};
const envelope = (docs, total = docs.length) => ({ data: { data: { diaServerResponse: [{
  response: { docs, numFound: total, start: 0 }, facet_counts: { facet_fields: emptyFacets },
}] } } });
const legislation = (id, overrides = {}) => ({
  id, title: 'Traditional Medicine Act', scope_region: 'en^South Africa|pt-br^África do Sul',
  fulltext: ['en|https://example.org/law'], official_ementa: ['Summary'],
  descriptor: ['Traditional Medicine'], publication_year: '2023', ...overrides,
});
const item = (id, overrides = {}) => ({ id, title: id, excerpt: '', link: '', ...overrides });
function serviceLoader(post) { return loader({ axios: { post } }); }

test('Summit LIS query includes GTMSummit without excluding it and uses the verified resource index', async () => {
  const calls = [];
  const load = serviceLoader(async (url, params) => {
    calls.push({ url, ...params });
    return envelope([{ id: 'lis-1', title: 'WHO', created_date: '20230101', link: [] }]);
  });
  const { LisService } = load('src/services/apiRepositories/LisService.ts');
  const service = new LisService();
  const result = await service.getLisResources(10, 0, 'en', [], false, 'GTMSummit');
  assert.equal(calls[0].url, '/api/evidencemaps');
  assert.equal(calls[0].query, 'thematic_area:"GTMSummit"');
  assert.equal(calls[0].lang, 'en');
  assert.equal(result.data[0].excerpt, '');
  await service.getLisResources(10, 0, 'en');
  assert.equal(calls[1].query, 'thematic_area:"TMGL" AND -thematic_area:"GTMSummit" AND -thematic_area:"TMGL-EV"');
});

test('Legislations keeps legislative records, excludes bibliographic sources and maps countries and missing fields', async () => {
  const calls = [];
  const load = serviceLoader(async (url, params) => {
    calls.push({ url, ...params });
    assert.equal(url, '/api/legislations');
    return envelope([
      legislation('africa-1'),
      legislation('africa-2', { fulltext: undefined, official_ementa: undefined, scope_region: undefined }),
    ]);
  });
  const { RegulationsAndPolicesService } = load('src/services/apiRepositories/RegulationAndPolices.ts');
  const result = await new RegulationsAndPolicesService().getResources(12, 0, 'en');
  assert.equal(calls[0].query, 'thematic_area:"TMGL"');
  assert.equal(result.totalFound, 2);
  assert.equal(result.data[0].country, 'South Africa');
  assert.equal(result.data[0].region, 'Africa');
  assert.equal(result.data[1].link, '');
  assert.equal(result.data[1].excerpt, '');
  assert.deepEqual(result.documentTypeFilter, [{ type: 'Legislation', count: 2 }]);
  assert.deepEqual(result.regionFilter, [{ type: 'Africa', count: 1 }]);
});

test('Summit preserves its four sources and includes African legislation and LIS records', async () => {
  const calls = [];
  const load = serviceLoader(async (url, params) => {
    calls.push({ url, ...params });
    if (url === '/api/legislations') return envelope([legislation('law-1')]);
    if (url === '/api/evidencemaps') return envelope([{ id: 'lis-1', title: 'LIS', abstract: '', created_date: '20230101', link: ['https://example.org'] }]);
    if (url === '/api/bibliographic') return envelope([{ id: 'bib-1', reference_title: ['Book'], publication_type: ['m'], publication_year: '2023' }]);
    if (url === '/api/multimedia') return envelope([{ id: 'media-1', title: 'Video', link: ['https://example.org'] }]);
    assert.fail(`Unexpected source ${url}`);
  });
  const { GlobalSummitService } = load('src/services/apiRepositories/GlobalSummitService.ts');
  const result = await new GlobalSummitService().getResources(12, 0, 'en');
  assert.deepEqual(new Set(result.data.map(d => d.id)), new Set(['law-1', 'lis-1', 'bib-1', 'media-1']));
  assert.equal(calls.find(c => c.url === '/api/legislations').query, 'thematic_area:"GTMSummit"');
  assert.equal(result.regionFilter[0].count, 1);
});

test('Regulations filters document languages independently of interface language before pagination', async () => {
  const calls = [];
  const docs = [
    legislation('a', { language: [' eng ', 'en', 'por'], publication_year: '2025' }),
    legislation('b', { language: ['es'], publication_year: '2024' }),
    legislation('c', { language: ['pt'], publication_year: '2023' }),
    legislation('d', { language: undefined }),
    legislation('e', { language: [' ', ''] }),
  ];
  const load = serviceLoader(async (url, params) => {
    calls.push({ url, ...params });
    // Exercise collecting facets and filtering across upstream pages.
    return envelope(docs.slice(params.start, params.start + 2), docs.length);
  });
  const { RegulationsAndPolicesService } = load('src/services/apiRepositories/RegulationAndPolices.ts');
  const service = new RegulationsAndPolicesService();
  const selected = [{ parameter: 'language', query: 'pt' }];
  const first = await service.getResources(1, 0, 'en', selected);
  assert.deepEqual(first.data.map(d => d.id), ['a']);
  assert.deepEqual(first.data[0].languages, ['en', 'pt']);
  assert.equal(first.totalFound, 2);
  assert.equal(first.hasNext, true);
  assert.deepEqual(first.languageFilter, [
    { type: 'en', count: 1 }, { type: 'es', count: 1 }, { type: 'pt', count: 2 },
  ]);
  assert.equal(calls[0].lang, 'en');
  assert.equal(calls[0].query, 'thematic_area:"TMGL"');
  const second = await service.getResources(1, 1, 'en', selected);
  assert.deepEqual(second.data.map(d => d.id), ['c']);
  assert.equal(second.hasNext, false);
  const combined = await service.getResources(12, 0, 'en', [
    ...selected, { parameter: 'language', query: 'es' },
    { parameter: 'year', query: '2024' },
  ]);
  assert.deepEqual(combined.data.map(d => d.id), ['b']);
  const missing = await service.getResources(12, 0, 'en', [{ parameter: 'language', query: 'fr' }]);
  assert.equal(missing.totalFound, 0);
  const cleared = await service.getResources(12, 0, 'en');
  assert.equal(cleared.totalFound, 5);
});

test('language options have readable labels and tolerate unknown codes', () => {
  const { languageLabel, documentLanguages } = loader()('src/helpers/language.ts');
  assert.equal(languageLabel('pt'), 'Portuguese');
  assert.equal(languageLabel('en'), 'English');
  assert.equal(languageLabel('invalid_code'), 'invalid_code');
  assert.deepEqual(documentLanguages(' PT_BR '), ['pt-br']);
  assert.deepEqual(documentLanguages(undefined), []);
});

test('pagination retrieves capped upstream pages beyond 10000 and reports incomplete/repeated pages', async () => {
  const { loadAllResources, collectionPage } = loader()('src/services/apiRepositories/resourceCollection.ts');
  const records = Array.from({ length: 10003 }, (_, i) => item(String(i)));
  const offsets = [];
  const result = await loadAllResources(async (count, start) => {
    offsets.push(start);
    return { ...collectionPage([], 0, 0), data: records.slice(start, start + Math.min(count, 750)), totalFound: records.length };
  });
  assert.equal(result.length, 10003);
  assert.equal(result.at(-1).id, '10002');
  assert.equal(offsets[1], 750);
  await assert.rejects(loadAllResources(async () => ({ data: [], totalFound: 1 })), /Incomplete/);
  await assert.rejects(loadAllResources(async () => ({ data: [item('same')], totalFound: 2 })), /Repeated/);
});

test('display pagination and facet counts match complete source records and selected filters', () => {
  const { collectionPage, repositoryQuery } = loader()('src/services/apiRepositories/resourceCollection.ts');
  const resources = [
    item('b', { year: '2023', country: 'South Africa', region: 'Africa', thematicArea: ['Medicine', 'Medicine'], documentType: 'Legislation' }),
    item('a', { year: '2023', country: 'South Africa', region: 'Africa', thematicArea: ['Medicine'], documentType: 'Legislation' }),
    item('c', { year: '2024', country: 'Brazil', documentType: 'Legislation' }),
  ];
  const page = collectionPage(resources, 1, 1, [{ parameter: 'country', query: 'South Africa' }]);
  assert.deepEqual(page.data.map(d => d.id), ['b']);
  assert.equal(page.totalFound, 2);
  assert.equal(page.hasNext, false);
  assert.deepEqual(page.thematicAreaFilter, [{ type: 'Medicine', count: 2 }]);
  assert.equal(page.regionFilter[0].count, 2);
  assert.equal(page.documentTypeFilter[0].count, 3);
  assert.equal(repositoryQuery('thematic_area:"GTMSummit"', [{ parameter: 'title', query: 'A "quoted" law' }]), 'thematic_area:"GTMSummit" AND title:"A \\"quoted\\" law"');
});
