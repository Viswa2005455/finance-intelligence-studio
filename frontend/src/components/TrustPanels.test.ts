import { describe, expect, it } from 'vitest';
import { hostsContacted } from './TrustPanels';
describe('network check', () => {
  it('counts hosts and resolves relative addresses to this site', () => {
    const r = hostsContacted([{ name: '/assets/a.js' }, { name: 'http://localhost:5173/b.css' }, { name: 'https://fonts.example.com/x.woff' }, { name: 'data:foo' }], 'localhost:5173');
    expect(r.find((h) => h.host === 'localhost:5173')?.count).toBe(2); expect(r.find((h) => h.host === 'fonts.example.com')?.count).toBe(1);
  });
});
