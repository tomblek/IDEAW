// Share link (Phase 3): a whole sketch packed into the URL hash (`#s=…`), deflated and base64url-encoded.
// No server: the link is the sketch. Opening one adds the sketch to the sketchbook as a new copy.
import { migrate, newId, type Sketch } from '@/model';

const PARAM = 's';

async function deflate(text: string): Promise<Uint8Array> {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function inflate(bytes: Uint8Array): Promise<string> {
  const stream = new Blob([bytes as BlobPart])
    .stream()
    .pipeThrough(new DecompressionStream('deflate-raw'));
  return new Response(stream).text();
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text: string): Uint8Array {
  const base = text.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(base + '='.repeat((4 - (base.length % 4)) % 4));
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

/** The URL for `sketch`: `href` without its hash, plus `#s=…`. */
export async function shareUrl(sketch: Sketch, href: string): Promise<string> {
  const payload = toBase64Url(await deflate(JSON.stringify(sketch)));
  const url = new URL(href);
  url.hash = `${PARAM}=${payload}`;
  return url.toString();
}

/** The sketch in a URL hash, or null when there is none or it is damaged. The copy gets a new id. */
export async function readSharedSketch(hash: string): Promise<Sketch | null> {
  const payload = new URLSearchParams(hash.replace(/^#/, '')).get(PARAM);
  if (!payload) return null;
  try {
    const sketch = migrate(JSON.parse(await inflate(fromBase64Url(payload))));
    return { ...sketch, id: newId(), updatedAt: Date.now() };
  } catch {
    return null;
  }
}
