import { decode } from 'he';

export interface EmbeddedFrame { src: string; title: string; height: number }

/** Read iframe embeds without executing pasted scripts or injecting HTML in the host. */
export function embeddedFrames(html: string): EmbeddedFrame[] {
  const frames: EmbeddedFrame[] = [];
  for (const match of html.matchAll(/<iframe\b([^>]*)>/gi)) {
    const attrs: Record<string, string> = {};
    for (const attr of match[1].matchAll(/([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g)) attrs[attr[1].toLowerCase()] = decode(attr[2] ?? attr[3] ?? attr[4] ?? '');
    try {
      const parsed = new URL(attrs.src);
      if (!['https:', 'http:'].includes(parsed.protocol)) continue;
      const height = Number.parseInt(attrs.height || '', 10);
      frames.push({ src: parsed.href, title: attrs.title || '', height: Number.isFinite(height) ? Math.min(5000, Math.max(200, height)) : 700 });
    } catch { /* Invalid iframe sources are ignored; no inline scripts are evaluated. */ }
  }
  return frames;
}
