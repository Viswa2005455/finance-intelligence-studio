import { useEffect } from 'react';
import { PublicShell } from '../components/PublicShell';
import { ReportA11y } from '../components/PhoneA11y';
import { Card } from '../components/ui';

/** Public page: what has been done and tested for accessibility, what has not, and how to report a barrier. */
export function Accessibility() {
  useEffect(() => { document.title = 'Accessibility: Finlight'; }, []);
  return (
    <PublicShell title="Accessibility">
      <section className="landing-hero" style={{ paddingTop: 20 }}>
        <h1 style={{ fontSize: 'clamp(30px, 5vw, 44px)' }}>Accessibility</h1>
        <p>Finlight aims to meet WCAG 2.1 level AA. Here is what is in place, what is tested, and what is not yet.</p>
      </section>
      <Card title="What you can adjust">
        <ul className="summary-list">
          <li>Text size (Normal, Large, Larger), high contrast, a plain background and reduced motion, in Settings.</li>
          <li>Light, dark or automatic themes.</li>
          <li>Full keyboard use: a skip link to the main content, Ctrl+K search, and shortcuts listed by pressing ?.</li>
          <li>Finance terms explain themselves on keyboard focus as well as hover.</li>
        </ul>
      </Card>
      <Card title="How it is tested">
        <ul className="summary-list">
          <li>Every page is scanned automatically with axe for WCAG A and AA issues before each release, on desktop.</li>
          <li>Every page is checked on a phone-sized screen so nothing scrolls sideways.</li>
          <li>Keyboard paths such as the skip link and shortcuts have automated tests.</li>
        </ul>
      </Card>
      <Card title="Known gaps">
        <ul className="summary-list">
          <li>The app has not yet been tested by people using screen readers. Automated checks catch many problems but not all.</li>
          <li>Some charts show detail visually; the same numbers are in the tables beside them.</li>
        </ul>
      </Card>
      <Card title="Report a barrier">
        <p style={{ margin: 0 }}>Use the Send feedback button inside the app and choose "Problem". Say which page and what got in the way.</p>
      </Card>
    <ReportA11y />
    </PublicShell>
  );
}
