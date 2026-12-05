import { describe, expect, it } from 'vitest';
import { NAV } from '../nav';
import { GROUP_HELP, SECTION_HELP } from './sectionHelp';

describe('section help', () => {
  it('explains every menu item and every menu group', () => {
    for (const n of NAV) {
      expect(SECTION_HELP[n.to], n.to).toBeDefined();
      expect(SECTION_HELP[n.to].what.length).toBeGreaterThan(20);
      expect(SECTION_HELP[n.to].why.length).toBeGreaterThan(15);
      expect(GROUP_HELP[n.group], n.group).toBeDefined();
    }
  });
});
