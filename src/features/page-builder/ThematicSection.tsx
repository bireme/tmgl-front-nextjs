import { useEffect, useState } from 'react';
import { Tabs } from '@mantine/core';
import type { PageBlock } from './schema';
import styles from './thematic.module.scss';

type Thematic = Extract<PageBlock, { acf_fc_layout: 'country_profiles' | 'regional_context' | 'feature_cards' }>;
type Profiles = Extract<Thematic, { acf_fc_layout: 'country_profiles' }>['profiles'];

function CountryProfiles({ profiles, anchor }: { profiles: Profiles; anchor: string }) {
  const seen = new Set<string>();
  const rows = profiles.filter(p => p.country.trim()).map(profile => {
    const slug = profile.country.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'profile';
    const base = anchor + '-' + slug;
    let id = base;
    let suffix = 2;
    while (seen.has(id)) id = base + '-' + suffix++;
    seen.add(id);
    return { id, profile };
  });
  const [selection, select] = useState('');
  useEffect(() => {
    const sync = () => select(window.location.hash.slice(1));
    sync();
    window.addEventListener('hashchange', sync);
    window.addEventListener('popstate', sync);
    return () => { window.removeEventListener('hashchange', sync); window.removeEventListener('popstate', sync); };
  }, []);
  const active = rows.find(row => row.id === selection) || rows[0];
  if (!active) return null;
  return <Tabs value={active.id} onChange={id => {
    if (!id || id === active.id) return;
    window.history.replaceState(window.history.state, '', '#' + id);
    select(id);
  }} keepMounted={false}>
    <Tabs.List aria-label={anchor}>{rows.map(({ id, profile }) => <Tabs.Tab key={id} value={id}>{profile.country}</Tabs.Tab>)}</Tabs.List>
    {rows.map(({ id, profile }) => <Tabs.Panel key={id} value={id}><article className={styles.profile} id={id}>
      <header><a href={'#' + id}>Link direto</a>{profile.profile_label && <small>{profile.profile_label}</small>}
        <h3>{profile.profile_title || profile.country}</h3><p>{profile.summary}</p></header>
      <div className={styles.details}>{profile.sections.map((section,i) => <details key={i} open={i === 0}>
        <summary>{String(i+1).padStart(2,'0')} · {section.heading}</summary><p>{section.body}</p>
      </details>)}</div></article></Tabs.Panel>)}
  </Tabs>;
}

export function ThematicSection({ block, index }: { block: Thematic; index: number }) {
  const context = block.acf_fc_layout === 'regional_context';
  return <section id={block.anchor || undefined} data-page-layout={block.acf_fc_layout} className={styles.section}>
    {block.section_label && <small>{block.section_label}</small>}
    {block.title && <h2>{block.title}</h2>}
    {!context && block.description && <p>{block.description}</p>}
    {context && <div className={styles.context}><p>{block.description}</p><aside>
      {(block.aside_title || block.aside_text || block.aside_label) && <div className={styles.highlight}>
        <small>{block.aside_label}</small><h3>{block.aside_title}</h3><p>{block.aside_text}</p></div>}
      {!!block.links.length && <div className={styles.links}><strong>{block.links_title}</strong>
        {block.links.map((link,i) => link.url ? <a href={link.url} key={i}>{link.label}</a> : <p key={i}>{link.label}</p>)}</div>}</aside></div>}
    {block.acf_fc_layout === 'country_profiles' && <CountryProfiles profiles={block.profiles} anchor={block.anchor || 'profiles-'+(index+1)} />}
    {block.acf_fc_layout === 'feature_cards' && <div className={`${styles.cards} ${styles[block.thematic_style]}`}>
      {block.items.map((card,i) => {
        const body = <>{block.thematic_style === 'topics' && <small>{String(i+1).padStart(2,'0')}</small>}
          {block.thematic_style === 'countries' && card.image && <img src={card.image} alt="" />}
          <h3>{card.title}</h3>{card.description && <p>{card.description}</p>}
          {card.label && <span>{card.label}</span>}</>;
        return card.url ? <a className={styles.card} key={i} href={card.url}>{body}</a> : <article className={styles.card} key={i}>{body}</article>;
      })}</div>}
  </section>;
}
