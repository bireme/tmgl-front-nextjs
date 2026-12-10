import { Anchor, Button } from '@mantine/core';
import { safeUrl } from './adapters';

interface CtaProps {
  cta: { label: string; url: string };
  color?: string;
  appearance?: 'button' | 'link';
  variant?: 'outline' | 'filled';
  fallbackLabel?: string;
  newTab?: boolean;
  suffix?: string;
  mt?: 'lg';
}

/** A saved label remains visible while its destination is being configured. */
export function Cta({ cta, color, appearance = 'button', variant = 'outline', fallbackLabel = '', newTab = false, suffix = '', mt }: CtaProps) {
  const href = safeUrl(cta.url);
  const label = cta.label.trim() || (href ? fallbackLabel : '');
  if (!label) return null;
  const content = <>{label}{suffix}</>;
  const target = newTab ? '_blank' : undefined;
  const rel = newTab ? 'noopener noreferrer' : undefined;
  const style = color ? { color, borderColor: color } : undefined;
  const spacing = mt ? 'xl' : 'md';
  const linkStyle = { display: 'inline-flex', alignItems: 'center' };
  if (appearance === 'link') return href
    ? <Anchor href={href} target={target} rel={rel} c={color} fz={17} fw={500} mt={spacing} style={linkStyle}>{content}</Anchor>
    : <Anchor component="button" type="button" aria-disabled="true" c={color} fz={17} fw={500} mt={spacing} style={linkStyle}>{content}</Anchor>;
  return href
    ? <Button component="a" href={href} target={target} rel={rel} variant={variant} style={style} size="md" mt={spacing}>{content}</Button>
    : <Button type="button" aria-disabled="true" variant={variant} style={style} size="md" mt={spacing}>{content}</Button>;
}
