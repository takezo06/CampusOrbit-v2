import { EMAIL_DOMAIN } from '@shared/rules';
import Page from '@/ui/Page';
import Section from '@/ui/Section';

export default function PrivacyPage() {
  return (
    <Page title="Privacy" narrow>
      <Section title="What we store">
        <p className="orbit-card">
          When you sign in with your @{EMAIL_DOMAIN} Google account, we store your name, your UP email
          address, and the reports and confirmations you make. Viewing sightings needs no account.
        </p>
      </Section>

      <Section title="Who sees names">
        <p className="orbit-card">
          The leaderboard shows signed-in students as first name and last initial. It is updated only
          once a day, so it does not show who has just reported. Admins can see full details so they
          can check reports. Public pages show no names, emails or account ids.
        </p>
      </Section>

      <Section title="What is saved on your phone">
        <p className="orbit-card">
          The app keeps the latest sightings, stops and vehicles so it works offline. Reports you make
          without signal are kept on your phone until they are sent. If you sign out while reports
          are waiting, they stay on the phone until you sign in again with the same account.
        </p>
      </Section>
    </Page>
  );
}
