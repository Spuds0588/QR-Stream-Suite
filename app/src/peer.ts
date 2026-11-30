/** PeerJS is fetched from its own asset only when someone picks the internet path,
 *  so the offline app never pays for it. The broker is the only server we ever touch. */

/** A link to the tiny receiver page, not the full app: it connects, downloads and disconnects. */
export const peerLink = (base: string, id: string) => {
  const u = new URL('peer.html', base);
  u.hash = `peer=${id}`;
  return u.href;
};

/** The big-screen page: it draws the frames the phone sends, so a room can scan one stream. */
export const castLink = (base: string, id: string) => {
  const u = new URL('cast.html', base);
  u.hash = `peer=${id}`;
  return u.href;
};

export const peerFromHash = (hash: string) => /(?:^#|&)peer=([\w-]+)/.exec(hash)?.[1] || '';

let loading: Promise<any> | null = null;

export function loadPeer(): Promise<any> {
  return (loading ??= new Promise((ok, fail) => {
    const s = document.createElement('script');
    s.src = new URL('peer-lib.js', location.href).href;
    s.onload = () => ok((window as { Peer?: unknown }).Peer);
    s.onerror = () => fail(new Error('peer-lib.js unavailable'));
    document.head.append(s);
  }));
}

/** Close every connection and unregister the id, so the broker keeps nothing after a transfer. */
export const dropPeer = (p: any) => {
  try {
    p?.destroy();
  } catch {
    /* already gone */
  }
};
