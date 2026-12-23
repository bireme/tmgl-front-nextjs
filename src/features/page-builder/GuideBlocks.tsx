import type { ReactNode } from 'react';
import type { PageBlock } from './schema';
import styles from './guide.module.scss';

type Guide = Extract<PageBlock, { acf_fc_layout: `guide_${string}` }>;
type LinkValue = { label: string; url: string };

function GuideLink({ link, button }: { link: LinkValue; button?: boolean }) {
  if (!link.label) return null;
  const className = button ? styles.button : undefined;
  return link.url ? <a className={className} href={link.url}>{link.label}</a> :
    <span className={className} aria-disabled={button || undefined}>{link.label}</span>;
}

export function GuideIndex({ block, following, children }: {
  block: Extract<Guide, { acf_fc_layout: 'guide_index' }>; following: PageBlock[]; children: ReactNode;
}) {
  const sections = following.filter(item => item.anchor);
  const links = block.sections.length ? block.sections.flatMap(item => {
    const target = sections.find(section => section.anchor === item.target);
    return target ? [{ url: '#' + target.anchor, label: item.label || target.title }] : [];
  }) : sections.map(section => ({ url: '#' + section.anchor, label: section.title }));
  const visible = links.filter(item => item.label);
  if (!visible.length) return <>{children}</>;
  const title = block.title || 'On this page';
  return <div className={styles.layout}>
    <nav className={styles.index} aria-label={title}><strong>{title}</strong>
      {visible.map((item, i) => <a key={i} href={item.url}>{item.label}</a>)}
    </nav>
    <div className={styles.sections}>{children}</div>
  </div>;
}

export function GuideBlock({ block }: { block: Exclude<Guide, { acf_fc_layout: 'guide_index' }> }) {
  const heading = block.title && <h2>{block.title}</h2>;
  switch (block.acf_fc_layout) {
    case 'guide_intro': return <div className={styles.intro}>
      {!!block.breadcrumbs.length && <nav aria-label="Breadcrumb" className={styles.crumbs}>{block.breadcrumbs.map((link, i) =>
        <span key={i}>{i > 0 && <b aria-hidden="true"> &gt; </b>}<GuideLink link={link} /></span>)}</nav>}
      <div className={styles.introGrid}><div>
        {block.eyebrow && <p className={styles.eyebrow}>{block.eyebrow}</p>}
        <h1>{block.title}</h1><p className={styles.lead}>{block.description}</p><GuideLink link={block.cta} button />
      </div>{(block.aside_title || block.aside_text) && <aside className={styles.disclaimer}><strong>{block.aside_title}</strong><p>{block.aside_text}</p></aside>}</div>
    </div>;
    case 'guide_steps': return <>{heading}<p>{block.description}</p><ol className={styles.steps}>{block.steps.map((step, i) =>
      <li key={i}><h3><span>{String(i+1).padStart(2,'0')}</span>{step.title}</h3><p>{step.body}</p></li>)}</ol></>;
    case 'guide_contact': return <div className={styles.contact}>{heading}<div className={styles.callout}><div>
      <h3>{block.panel_title}</h3><p>{block.description}</p></div><GuideLink link={block.cta} button /></div></div>;
    case 'guide_matrix': return <>{heading}<div className={styles.matrix}><figure>
      <div className={styles.scrollTable}><table><thead><tr><th scope="col">{block.row_heading}</th>{block.columns.map((c,i) => <th key={i} scope="col">{c.label}</th>)}</tr></thead>
      <tbody>{block.rows.map((row,i) => <tr key={i}><th scope="row">{row.label}</th>{block.columns.map((_,j) => {
        const cell = row.cells[j];
        return <td key={j}>{cell && cell.bubble !== 'none' && <i aria-hidden="true" className={styles[cell.bubble]} />}{cell?.label}</td>;
      })}</tr>)}</tbody></table></div>
      <figcaption>{block.caption}</figcaption><GuideLink link={block.cta} /></figure>
      <div><strong>{block.notes_title}</strong>{block.description && <p>{block.description}</p>}{block.notes.map((note,i) => <p key={i}><b>{note.lead}</b> {note.body}</p>)}</div></div></>;
    case 'guide_resources': return <>{heading}{block.description && <p>{block.description}</p>}<div className={styles.columns}>
      {block.columns.map((column,i) => <div key={i}><strong>{column.title}</strong>{column.body && <p>{column.body}</p>}
        {!!column.links.length && <ul>{column.links.map((link,j) => <li key={j}><GuideLink link={link} /></li>)}</ul>}
      </div>)}</div>{block.closing && <p><b>{block.closing}</b></p>}</>;
  }
}
