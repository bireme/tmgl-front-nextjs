/** Shared by the editor export, request validation and the renderer. */
export const sourceCatalog = {
  posts: { label: 'News', kind: 'wordpress', endpoint: 'posts', route: 'news' },
  featured_stories: { label: 'Featured stories', kind: 'wordpress', endpoint: 'featured_stories', route: 'featured-stories' },
  event: { label: 'WordPress events', kind: 'wordpress', endpoint: 'event', route: 'events' },
  'thematic-pages': { label: 'Thematic pages', kind: 'wordpress', endpoint: 'thematic-pages', route: 'thematic-page' },
  dimensions: { label: 'Dimensions', kind: 'wordpress', endpoint: 'dimensions', route: 'dimensions' },
  rss: { label: 'Recent literature reviews (RSS)', kind: 'rss' },
  evidence_maps: { label: 'Evidence maps', kind: 'repository' },
  journals: { label: 'Journals', kind: 'repository' },
  multimedia: { label: 'Multimedia', kind: 'repository' },
  lis: { label: 'Databases and repositories (LIS)', kind: 'repository' },
  direve: { label: 'Events (DIREVE)', kind: 'repository' },
  regulations: { label: 'Regulations and policies', kind: 'repository' },
  global_summit: { label: 'Global Summit', kind: 'repository' },
} as const;

export type SourceId = keyof typeof sourceCatalog;
export const sourceIds = Object.keys(sourceCatalog) as [SourceId, ...SourceId[]];
export const editorialLayouts = ['story_header', 'byline', 'story_section', 'video', 'story_image', 'story_gallery'] as const;
export const pageLayouts = ['hero', 'infographic', 'feature_cards', 'multi_card_block', 'single_card_block', 'testimonials', 'engagement_panel', 'html_block', 'impact_data', 'text_section', 'resources', 'html_embed', 'events_banner', 'related_videos', 'guide_intro', 'guide_index', 'guide_steps', 'guide_contact', 'guide_matrix', 'guide_resources', 'regional_context', 'country_profiles'] as const;
