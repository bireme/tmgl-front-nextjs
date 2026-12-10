import { SimpleGrid } from '@mantine/core';
import { ResourceCard } from '@/components/feed/resourceitem';
import resourceStyles from '@/styles/components/resources.module.scss';
import { plainText, safeUrl } from './adapters';
import type { ContentCard } from './schema';

/** Use the same card component and styles as EvidenceMapsFeed for every grid source. */
export function CollectionGrid({ cards, columns }: { cards: ContentCard[]; columns: number }) {
  return <SimpleGrid cols={{ base: 1, sm: Math.min(2, columns), md: columns }} spacing={30} verticalSpacing={30}>
    {cards.map((card, index) => {
      const description = plainText(card.description);
      const tags = card.tags?.length ? card.tags : card.label ? [{ name: card.label, type: 'type' }] : [];
      return <ResourceCard
        key={`${card.id}-${index}`}
        displayType="column"
        className={resourceStyles.GridMode}
        title={plainText(card.title)}
        excerpt={description.slice(0, 180) + (description.length > 180 ? '...' : '')}
        image={safeUrl(card.image)}
        tags={tags}
        link={safeUrl(card.href) || undefined}
      />;
    })}
  </SimpleGrid>;
}
