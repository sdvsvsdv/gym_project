/**
 * First http(s) link in a text, or `undefined`. Share sheets often paste a title with the link.
 * Everything else, such as `javascript:`, is refused, so call this before saving and before
 * rendering: a restored backup may hold any string.
 */
export function safeHttpUrl(input: string | undefined): string | undefined {
  const text = input?.trim();
  if (!text) return undefined;
  const found = /https?:\/\/[^\s<>"']+/i.exec(text)?.[0];
  const bareDomain = /^(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:\/\S*)?$/i.test(text) ? `https://${text}` : undefined;
  const candidate = found ?? bareDomain;
  if (!candidate) return undefined;
  try {
    const url = new URL(candidate);
    const isWeb = url.protocol === 'https:' || url.protocol === 'http:';
    return isWeb && url.hostname.includes('.') ? url.href : undefined;
  } catch {
    return undefined;
  }
}

const SITE_NAMES: [suffix: string, name: string][] = [
  ['youtube.com', 'YouTube'],
  ['youtu.be', 'YouTube'],
  ['tiktok.com', 'TikTok'],
  ['instagram.com', 'Instagram'],
  ['facebook.com', 'Facebook'],
  ['fb.watch', 'Facebook'],
];

/** Readable name of the site behind a link that already passed `safeHttpUrl`. */
export function siteName(url: string): string {
  const host = new URL(url).hostname.replace(/^www\./, '');
  return SITE_NAMES.find(([suffix]) => host === suffix || host.endsWith(`.${suffix}`))?.[1] ?? host;
}
