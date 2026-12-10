import type { ReactNode } from 'react';
import { Flex } from '@mantine/core';
import styles from '@/styles/components/sections.module.scss';

export interface EventsSectionFrameProps {
  image?: string;
  theme?: 'light' | 'dark';
  children: ReactNode;
  className?: string;
  contentClassName?: string;
}

/** Shared presentation for the existing event section and editorial portal banners. */
export function EventsSectionFrame({ image = '/local/png/img-events.png', theme = 'dark', children, className = '', contentClassName = '' }: EventsSectionFrameProps) {
  const overlay = theme === 'dark'
    ? 'linear-gradient(90deg, rgb(5 29 97 / 88%) 5.19%, rgba(12, 43, 100, 0) 100%)'
    : 'linear-gradient(90deg, rgba(255,255,255,.97) 35%, rgba(255,255,255,.12) 100%)';
  return <div className={`${styles.EventsSection} ${className}`} data-event-theme={theme} style={{ backgroundImage: `${overlay},url(${JSON.stringify(image)})` }}>
    <div>
      <Flex py={80} px="12%">
        <Flex direction="column" justify="space-between" className={`${styles.EventsContent} ${contentClassName}`}>
          {children}
        </Flex>
      </Flex>
    </div>
  </div>;
}
