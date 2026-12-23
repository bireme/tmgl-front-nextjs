# TMGL Page Builder

Recurso independente e opt-in, disponível na nova rota global `/portal/:slug`. Nenhuma página, seção existente, API existente ou conteúdo publicado foi migrado. Importar o módulo ou instalar os campos não altera os templates atuais.

## Entregas

- Frontend: `src/features/page-builder`, com contrato validado, catálogo de fontes, adaptadores e renderizador Mantine.
- WordPress: `wordpress/tmgl-page-builder`, plugin de campos ACF, JSON local e exportação importável.
- Testes: `tests/page-builder.test.cjs`.
- Template global: `src/pages/portal/[slug].tsx`, com carregamento em `src/server/portalPage.ts` e testes em `tests/portal-page.test.cjs`.
- Gerador dos campos: `python3 scripts/generate-page-builder-acf.py`. Ao mudar fontes/layouts, atualizar o contrato e o gerador; os testes verificam a correspondência entre os dois.

## Instalação futura no WordPress

Requer ACF PRO com Flexible Content, Repeater e REST API habilitados. O pacote ainda não foi instalado em um WordPress remoto.

Escolher **uma** alternativa para evitar dois grupos editoriais idênticos:

1. Copiar a pasta `wordpress/tmgl-page-builder` para `wp-content/plugins/` e ativar o plugin; ele registra o grupo versionado com `acf_add_local_field_group`.
2. Importar `wordpress/tmgl-page-builder/acf-import.json` em ACF → Tools → Import. Nesse caso, não ativar o plugin de campos.

O grupo aparece em Portals, páginas, posts, featured stories, países, dimensões e páginas temáticas. A opção **Enable block composition** revela os layouts. Em páginas publicadas da instância global, essa opção também habilita a URL `/portal/<slug>`. Nos demais tipos de conteúdo, os blocos continuam disponíveis para preparação de uma futura integração; seus templates atuais não mudam.

## Criar uma página global em `/portal/:slug`

1. Instalar o pacote ACF acima na instância **global** do WordPress.
2. Criar um conteúdo em **Portal** (ou uma página em **Pages**) e definir seu título e slug, por exemplo `research`.
3. Ativar **Enable block composition**.
4. Adicionar os itens em **Page components**, preencher seus campos e arrastá-los para a ordem desejada. Blocos podem se repetir, inclusive multicards com fontes diferentes.
5. Publicar a página e acessar `/portal/research` no frontend.

A rota busca primeiro `portal` pelo slug na instância global, com `status=publish`. Se não houver resultado ou o tipo Portal não estiver registrado na REST API, consulta `pages` para manter a compatibilidade. Falhas de rede e indisponibilidade da API não acionam esse fallback. Ela exige `acf.tmgl_builder_enabled` verdadeiro (`true`, `1` ou `"1"`). Páginas ausentes, não publicadas ou sem ativação retornam 404. Indisponibilidade do WordPress continua sendo erro de servidor, não um falso 404.

O header, o elemento `main` e o footer são os globais já fornecidos por `_app`, sem duplicação. O conteúdo interno vem exclusivamente de `acf.page_components`; título visual, banners, cards e demais seções são controlados pela composição. O título da página WordPress alimenta os metadados. Uma composição vazia mostra uma mensagem de ausência de conteúdo, mantendo header e footer.

Ao navegar de uma página regional/de país para `/portal/:slug`, o template limpa `regionName` e `countryName`. O contexto padrão dos blocos inclui o idioma da página e a estratégia RSS global (`globalConfig.acf.filter_rss`), sem herdar região ou país. Uma fonte regional só será usada se o editor a escolher explicitamente no próprio bloco.

A URL antiga de uma página não é redirecionada nem substituída. Nenhum post ou menu é alterado automaticamente. Para disponibilizar uma página em menus, cadastrar o link `/portal/<slug>` no menu global quando desejado.

Os nomes dos post types precisam corresponder aos registrados em cada instância WordPress. O JSON usa `portal`, `page`, `post`, `featured_stories`, `countries`, `dimensions` e `thematic-pages`. `show_in_rest` está habilitado no grupo; confirmar a presença de `acf.page_components` numa resposta REST após a instalação. Não há hooks de template, gravação automática de posts ou atualização de opções globais no plugin.

## Layouts

Os layouts têm `anchor`, `title` e `description`, exceto `html_embed`, cujo editor mostra somente título e HTML. `anchor` é opcional e deve ser único na composição.

| Layout | Campos específicos |
| --- | --- |
| `hero` | `background_image`, `image`, `ctas[]`; `hero_layout`, `hero_height`, `search_url`, `search_query`, `search_links[]` |
| `infographic` | `image` com `url`, `alt`, `caption`; `component_layout`; `hotspots[]` com `label`, `description`, `url`, `x`, `y` |
| `feature_cards` | `items[]`: `title`, `description`, `image`, `url`, `label` |
| `multi_card_block` | Fonte e opções de coleção descritas abaixo |
| `single_card_block` | Mesmas fontes; carrega e exibe somente um resultado |
| `testimonials` | `items[]`: `quote`, `author`, `role`, `image`; `cta` |
| `engagement_panel` | `items[]`, `image`, `background_color` hexadecimal, `cta` |
| `html_block` | `html_content`, `css_content`, `frame_height` entre 100 e 5000 px |
| `impact_data` | `items[]`: `value`, `label`, `description` |
| `story_header` | `subtitle`, `tags[]` com `label` |
| `byline` | `author` |
| `story_section` | `content` em HTML |
| `video` | `video_url`, `poster` |
| `story_image` | `image` com `url`, `alt`, `caption` |
| `story_gallery` | `images[]` com `url`, `alt`, `caption` |
| `text_section` | `content` com parágrafos, `disclaimer_title`, `disclaimer` opcional |
| `resources` | `items[]` com `title`, `image`, `url`, na ordem manual |
| `html_embed` | Somente `title` e `html_content`, com suporte a iframe de dashboard |
| `events_banner` | `background_image`, `eyebrow`, `theme`, `cta`, `open_new_tab` |
| `related_videos` | Até três `items[]` com `title`, `image`, `url`; `cta`, `background_color` |

### Composição do wireframe Clinical Trials

O catálogo agora tem 20 layouts. Para montar o modelo do PDF na rota `/portal/<slug>`, adicionar nesta ordem (a ordem continua livre):

1. **Hero / banner**: `hero_layout=compact_search`, imagem de fundo, título e subtítulo. `hero_height` controla a altura mínima entre 240 e 600 px (padrão 360), menor que o hero de home. A busca usa a URL iAHx configurada em `search_url` ou `BASE_SEARCH_URL`. `search_query` adiciona um escopo fixo com AND à busca digitada, preservando também o `q` da URL. `search_links` define os links abaixo da busca; vazio usa Advanced search e Subject Headings.
2. **Text / About + optional disclaimer**: título, texto simples com parágrafos e disclaimer opcional abaixo do texto. O painel inteiro do disclaimer fica oculto quando vazio.
3. **Multiple cards — Recent Clinical Trials**: fonte `rss`, estratégia clínica em `filter_rss`, `section_layout=sidebar_carousel` e a cor desejada em `background_color`. O título aparece acima; descrição e CTA ficam à esquerda, com o carrossel à direita. No celular, a descrição precede o carrossel. A estratégia clínica deve ser configurada pela equipe editorial; não foi criada uma consulta clínica presumida em produção.
4. **Resources (manual tiles)**: repetir itens com imagem/ícone, título e link. Cada tile inteiro é clicável. A sequência dos itens é a cadastrada no ACF.
5. **HTML / embed (analytics)**: informar título e colar o HTML do iframe do dashboard. O renderer usa `src`, `title` e `height` do iframe; altura padrão 700 px. Scripts inline colados junto do embed não são executados. Para fornecedores que entregam apenas um script, solicitar/utilizar a versão iframe do embed. Se não houver iframe válido, o HTML é exibido no documento isolado padrão.
6. **Multiple cards — Evidence maps**: fonte `evidence_maps`, título, descrição/subtítulo, `cards_layout=grid` e `cards_columns=4` para as quatro colunas do modelo. Filtros e quantidade continuam configuráveis.
7. **Events-style editorial banner**: reutiliza `EventsSectionFrame`, o mesmo componente visual da seção de eventos, com conteúdo manual: imagem de fundo, chamada superior opcional, título/texto e botão. `theme` escolhe overlay claro/escuro. O botão abre em nova aba por padrão; `open_new_tab` permite trocar esse comportamento. Quando a imagem estiver vazia no banner editorial, usa a imagem padrão de eventos. O tema claro aplica a tipografia de citação do wireframe e a chamada superior em azul; o tema escuro segue a tipografia da seção de eventos.
8. **Related videos (curated)**: reutiliza `FixedRelatedVideosSection` do TMGL, com um vídeo principal e até dois laterais. Cada vídeo tem título, thumbnail e URL opcional. Itens com título ou imagem continuam visíveis sem URL, sem navegação ao clicar; apenas linhas inteiramente vazias são ignoradas. Sem itens e sem CTA, o bloco fica oculto. Se o CTA estiver preenchido, título e CTA continuam visíveis enquanto os vídeos são cadastrados. O CTA inferior é opcional.

Nenhuma página publicada foi preenchida a partir do PDF. `scripts/fixtures/clinical-portal.cjs` é apenas uma composição ilustrativa para prévia local, sem criar conteúdo no WordPress.

O JSON atualizado para importar em ACF → Tools → Import é `wordpress/tmgl-page-builder/tmgl-acf-page-builder.json` (equivalente a `acf-import.json`). Ele mantém as chaves existentes e acrescenta os campos/layouts; não remove os valores de posts. Se o grupo for registrado pelo plugin, atualizar os arquivos do plugin em vez de criar uma segunda cópia do grupo pela importação.

`services` e `trilhas_de_busca` não fazem parte do catálogo. Os seis layouts editoriais podem compor conteúdo e histórias; não exigem mudanças nos templates antigos. A sequência é livre e os layouts podem se repetir. Um bloco desconhecido ou inválido gera um diagnóstico por `onIssues`, sem impedir seus irmãos válidos. Âncoras repetidas são removidas das ocorrências posteriores e geram diagnóstico.

Os hotspots usam coordenadas percentuais de 0 a 100, relativas à imagem; funcionam com mouse e teclado por meio de `details/summary`. Infográficos usam imagem e hotspots cadastrados no próprio ACF, pois o TMGL não possui a fonte `infographics` do SUS Digital.

## Fontes de coleção

| `information_source` | Integração | Comportamento |
| --- | --- | --- |
| `posts` | WordPress `posts` | Notícias; tags/categorias podem delimitar o conjunto editorial |
| `featured_stories` | WordPress `featured_stories` | Histórias |
| `event` | WordPress `event` | Eventos editoriais |
| `thematic-pages` | WordPress `thematic-pages` | Páginas temáticas |
| `dimensions` | WordPress `dimensions` | Dimensões |
| `rss` | `/api/rssfeed` | Recent literature reviews; estratégia de busca existente |
| `evidence_maps` | `EvidenceMapsService.getResources` | Mapas de evidências |
| `journals` | `JournalsService.getResources` | Periódicos |
| `multimedia` | `MultimediaService.getDefaultResources` | Multimídia, com thumbnails |
| `lis` | `LisService.getDefaultResources` | Bases e repositórios |
| `direve` | `DireveService.getDireveResources` | Eventos da fonte DIREVE; os eventos WordPress têm sua fonte própria |
| `regulations` | `RegulationsAndPolicesService.getResources` | Coleção legislativa existente |
| `global_summit` | `GlobalSummitService.getResources` | Coleção agregada existente |

Os multicards não carregam fontes do SUS Digital. Reutilizam as configurações de ambiente e as APIs atuais do TMGL; credenciais continuam nos handlers existentes no servidor. As coleções agregadas preservam seus escopos e regras de filtragem. Algumas delas carregam a coleção completa para aplicar filtros; esse custo já existe no serviço original e deve ser considerado ao montar uma página com muitos blocos.

### Opções comuns

- `card_amount`: inteiro de 1 a 24, padrão 3. No card único o limite efetivo é sempre 1.
- `cards_layout`: `grid`, `carousel` ou `featured`. Card único usa `featured`.
- Todos os multicards com `cards_layout=grid`, independentemente da fonte, reutilizam o `ResourceCard` e a classe `GridMode` do feed de Evidence Maps: fundo cinza, imagem interna arredondada, tipografia, resumo limitado a 180 caracteres, tags disponíveis na fonte e botão de seta. Os adaptadores preservam descritores e tags de posts para esse layout. Não exige reimportação do ACF.
- `cards_columns`: número de colunas do grid no desktop, de 1 a 4; padrão 3.
- `section_layout`: `standard` ou `sidebar_carousel`. A segunda opção força carrossel no multicard e posiciona descrição/CTA na coluna esquerda.
- `background_color`: cor hexadecimal opcional para toda a seção; texto e botão usam contraste adequado ao fundo.
- `language`: código opcional; vazio herda o idioma do contexto. Aplica-se aos serviços que aceitam idioma. Mapas de evidências usam o comportamento atual do serviço, que não recebe idioma de consulta.
- `cta`: `{ label, url }`. O rótulo preenchido permanece visível mesmo com URL vazia. Sem destino, o CTA é um botão sem navegação; ao preencher a URL, vira um link. CTAs inteiramente vazios ficam ocultos. A mesma regra vale para os botões do hero, banner, vídeos, depoimentos e painel de engajamento.

### Opções de WordPress

- `region`: slug opcional da instância; vazio herda `context.region`.
- `country`: slug opcional do país; vazio herda `context.country`. É resolvido em ID na taxonomia da instância selecionada. País sem correspondência resulta em coleção vazia.
- `tags[]`, `categories[]`, `selected_ids[]`: objetos `{ id: number }`.
- `order`: `asc` ou `desc`; `orderby`: `date`, `title` ou `include`. `include` exige IDs selecionados.

Links regionais são gerados para os detalhes regionais existentes de histórias e dimensões. Notícias, eventos e páginas temáticas usam suas rotas globais de detalhes, já que não têm templates regionais equivalentes.

### Opções de repositórios

`filters[]` contém `{ parameter, query }` no formato aceito pelo serviço selecionado. Por exemplo, as coleções normalizadas usam `country`, `region`, `year`, `descriptor`, `document_type`, `resource_type`, `language` e `title`, conforme o serviço. Não são todos suportados por todas as fontes; manter os parâmetros da tela de filtros equivalente no portal. A ordenação é a do serviço atual, sem oferecer uma ordenação fictícia no editor.

`context.repositoryRegion` e `context.repositoryCountry` recebem os **rótulos de facetas** usados por esses serviços, como `Africa` e `Ghana`. São distintos de `context.region` e `context.country`, que são slugs WordPress, como `afro` e `ghana`. O host deve fornecer os rótulos corretos ao integrar uma página regional ou de país.

### Opções de RSS

- `filter_rss`: estratégia de consulta existente; vazio herda `context.rssFilter`.
- `rss_query`: busca textual opcional.
- Idioma, offset e quantidade são limitados pelo bloco, mesmo quando a estratégia contém outros valores.

Uma estratégia deve existir no bloco ou no contexto. Sem ela, o bloco mostra erro de configuração em vez de consultar uma coleção genérica fora do escopo editorial do TMGL.

Ao integrar uma região, passar sua estratégia `region_filter` já existente como `context.rssFilter`, em vez de inventar um filtro a partir do slug da instância.

Os campos específicos aparecem condicionalmente no ACF. Ao trocar a fonte, o normalizador descarta valores antigos de campos agora ocultos. A API tipada valida configurações incompatíveis recebidas diretamente.

## Uso em outros templates — exemplo, sem alteração de página atual

```tsx
import { PageBuilder } from '@/features/page-builder';

// Somente no template que for autorizado a usar a composição nova:
<PageBuilder
  components={post.acf.page_components}
  context={{
    language: 'en',
    region: 'afro',
    country: 'ghana',
    repositoryRegion: 'Africa',
    repositoryCountry: 'Ghana',
    rssFilter: regionalRssStrategy,
  }}
  onIssues={(issues) => console.warn('Invalid page components', issues)}
/>
```

Composição mínima de dois multicards independentes:

```json
[
  {
    "acf_fc_layout": "multi_card_block",
    "title": "Featured stories",
    "information_source": "featured_stories",
    "card_amount": 3,
    "cards_layout": "grid"
  },
  {
    "acf_fc_layout": "multi_card_block",
    "title": "Evidence maps",
    "information_source": "evidence_maps",
    "card_amount": 6,
    "cards_layout": "carousel"
  }
]
```

O renderizador não escolhe fallback legado nem decide a migração de uma página. Se receber uma composição vazia, não renderiza nada. Essa decisão será do template quando a migração for executada.

### Renderização no servidor e dados pré-carregados

Blocos estáticos são renderizáveis no servidor. `loadCollection` em `sources.ts` é o carregador **do navegador**, pois reutiliza serviços atuais que chamam `/api/...` e usam dependências do browser. Sem dados iniciais, o servidor mostra o estado de carregamento do bloco; os cards chegam por SWR no navegador.

Para SSR dos cards, o contrato aceita `initialCollections` indexado por `collectionKey(block, context)`, contendo `ContentCard[]` já preparados pelo servidor. O mesmo objeto de contexto deve ser usado na chave e no renderizador. Dados iniciais não são consultados novamente no mount. Um host também pode fornecer `loadCollection` próprio para revalidação e retry. O projeto não ganhou consultas de SSR em páginas atuais.

```tsx
import { collectionKey, parsePageComponents, PageBuilder } from '@/features/page-builder';

const { components } = parsePageComponents(rawAcf.page_components);
const context = { language: 'en' };
const initialCollections = {
  [collectionKey(collectionBlock, context)]: serverPreparedCards,
};

<PageBuilder components={components} context={context} initialCollections={initialCollections} />
```

As mensagens podem ser traduzidas pelo host usando `messages`: `loading`, `error`, `empty`, `retry`, `previous`, `next`. Falhas de fonte são exibidas no próprio bloco com retry; uma resposta vazia é tratada separadamente.

## HTML, mídia e acessibilidade

HTML/CSS personalizados e seções HTML de histórias são renderizados em iframes isolados. Scripts, formulários e iframes embutidos não executam; o CSS não altera a página. `html_block.frame_height` controla a altura; seções HTML de história usam 500 px com rolagem interna. Vídeos devem usar o layout de vídeo, que suporta MP4/WebM/Ogg, YouTube e Vimeo. Outros links são exibidos como links.

Para dashboards com iframe, usar **`html_embed`**, que cria um iframe direto a partir do HTML fornecido; a aplicação externa pode executar seu próprio JavaScript dentro do iframe, sem executar atributos de evento ou scripts colados no HTML do editor. O servidor do dashboard precisa permitir incorporação por iframe.

Cards têm links semânticos, títulos e imagens decorativas; imagens editoriais têm texto alternativo configurável. O carrossel usa rolagem nativa, botões com rótulos e foco por teclado. Hotspots usam interação nativa por teclado. URLs de conteúdo aceitam HTTP(S), caminho local ou âncora; protocolos executáveis são rejeitados.

## Validação

```sh
node tests/page-builder.test.cjs
node tests/portal-page.test.cjs
node tests/clinical-portal-blocks.test.cjs
npm test
npm run typecheck
npx eslint src/features/page-builder tests/page-builder.test.cjs --max-warnings=0
node scripts/preview-page-builder.cjs /tmp
node scripts/preview-page-builder.cjs /tmp --clinical
npm run build
```

Os testes cobrem todos os layouts/fontes, sincronismo dos campos ACF, repetição/ordem, respostas vazias de ACF, mudanças de fonte com valores ocultos, IDs de país na instância correta, limites de quantidade, URLs, falha de upstream, SSR com dados preparados e isolamento do HTML. Validação de instalação em ACF PRO e consultas aos serviços reais deve ocorrer em homologação quando o recurso for instalado; nenhum ambiente remoto foi modificado.

A prévia estática usa Puppeteer e gera HTML e capturas desktop/mobile em `/tmp`, sem criar uma rota no portal. Ela verifica os 20 layouts, hotspots com mouse/teclado, conteúdo do iframe, bloqueio de scripts no HTML e ausência de overflow horizontal no celular. Com `--clinical`, renderiza os oito blocos na sequência do modelo e verifica hero compacto, recursos e carregamento do iframe do dashboard. Requisições externas são substituídas por respostas de teste ou bloqueadas; ilustrações de exemplo são locais. A prévia estática não hidrata React, portanto os botões de carrossel e a consulta/retry por SWR são verificados separadamente pelo código e pelos contratos dos testes, não por essa prévia.

### Evidence Maps About

On the global WordPress Page with the path `evidence-maps/about`, enable **Enable block composition**. The frontend uses the reference layout while the composition is empty. Saved rows then control the page. The TMGL Page Builder Fields plugin prefills a new composition in the editor. For an ACF Tools JSON installation, the same prefill is available by installing `evidence-maps-about-editor.php` with `evidence-maps-about-preset.json` in the same WordPress plugin directory.

Place **Sticky section index** after the introduction. It groups the following blocks until another index or the end of the page. Give each destination a unique **Anchor**, such as `methodology`. The index lists anchored headings automatically, or its **Sections** repeater can select and order specific anchors. On mobile the index appears above the content.

Contact and reference URLs are editable. A label with an empty URL has no link. The starter uses the existing text section for eligibility and governance. Add the approved copy there.
