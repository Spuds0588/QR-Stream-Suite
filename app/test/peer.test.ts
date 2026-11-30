import { describe, expect, it } from 'vitest';
import { peerFromHash, peerLink } from '../src/peer';

describe('peer handoff link', () => {
  it('builds a link and reads the peer id back', () => {
    const link = peerLink('https://example.com/app/?mode=send#old', 'ab12-cd34');
    expect(link).toBe('https://example.com/app/?mode=send#peer=ab12-cd34');
    expect(peerFromHash(new URL(link).hash)).toBe('ab12-cd34');
  });

  it('ignores hashes that are not a peer id', () => {
    expect(peerFromHash('')).toBe('');
    expect(peerFromHash('#mode=receive')).toBe('');
    expect(peerFromHash('#peer=')).toBe('');
  });
});
