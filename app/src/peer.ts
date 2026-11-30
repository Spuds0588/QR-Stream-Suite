/** PeerJS is fetched from its own asset only when someone taps the internet button,
 *  so the offline app never pays for it. The broker is the only server we ever touch. */

export const peerLink = (base: string, id: string) => {
  const u = new URL(base);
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
