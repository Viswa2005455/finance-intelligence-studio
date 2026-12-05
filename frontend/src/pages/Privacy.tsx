import { useEffect } from 'react';
import { PublicShell } from '../components/PublicShell';
import { Card } from '../components/ui';

/** Public page: what the app stores, where, for how long, and how to take it away. Plain words, no legal claims beyond what the app does. */
export function Privacy() {
  useEffect(() => { document.title = 'Privacy: Finlight'; }, []);
  return (
    <PublicShell title="Privacy">
      <section className="landing-hero" style={{ paddingTop: 20 }}>
        <h1 style={{ fontSize: 'clamp(30px, 5vw, 44px)' }}>Your data, in plain words</h1>
        <p>What Finlight keeps, why, for how long, and how you remove it.</p>
      </section>
      <Card title="What is stored">
        <ul className="summary-list">
          <li>Your account: email, display name and a scrypt hash of your password. The password itself is never stored.</li>
          <li>Your projects, saved models with every version, uploaded files and what the app read from them.</li>
          <li>A history of your own actions (sign-ins, saves, uploads, exports), so you can see what happened in your account.</li>
          <li>Feedback you choose to send.</li>
        </ul>
      </Card>
      <Card title="What is not stored or shared">
        <ul className="summary-list">
          <li>Nothing is sold, and nothing is sent to an AI or analytics service unless an administrator has switched an AI provider on and you choose to use it.</li>
          <li>If a page fails, a short note goes to the server log: the error text, the page address without any query string, and the version. It contains no account details.</li>
          <li>Calculator inputs, pinned pages and similar preferences stay in your own browser.</li>
        </ul>
      </Card>
      <Card title="How long it is kept">
        <ul className="summary-list">
          <li>Uploaded files are deleted automatically after the retention period shown in Settings.</li>
          <li>Saved models and history are kept until you delete them. Expired sign-in sessions are removed automatically.</li>
        </ul>
      </Card>
      <Card title="Your controls">
        <ul className="summary-list">
          <li>Download everything: Settings, Export all my data (JSON), or an Excel workbook of your saved models.</li>
          <li>Delete all your data but keep the account, or delete the account permanently: Settings, Privacy and your data.</li>
          <li>Questions about your data: use the Send feedback button inside the app.</li>
        </ul>
      </Card>
      <p className="faint" style={{ fontSize: 12.5 }}>This page describes how the app works. It is not legal advice. If you run Finlight for clients, check your own obligations under the data-protection law that applies to you.</p>
    </PublicShell>
  );
}
