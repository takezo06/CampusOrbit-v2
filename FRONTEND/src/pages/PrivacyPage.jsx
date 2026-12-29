import { EMAIL_DOMAIN } from '@shared/rules';
import Page from '@/ui/Page';
import Section from '@/ui/Section';

export default function PrivacyPage() {
  return (
    <Page title="Privacy" narrow>
      <Section title="What we store">
        <p className="orbit-card">
          When you sign in with your @{EMAIL_DOMAIN} Google account, we store your name, your UP email
          address, the reports and confirmations you make, and the points they earn. Viewing sightings
          needs no account.
        </p>
      </Section>

      <Section title="Who sees names">
        <p className="orbit-card">
          The leaderboard is for signed-in students. It shows each student's first name, last initial,
          level and rank, and only you see your points there. It is updated only once a day, so it does
          not show who has just reported. When others confirm your sighting, you see how many, not who.
          Admins can see full details so they can check reports. Public pages show no names, emails or
          account ids.
        </p>
      </Section>

      <Section title="What is saved on your phone">
        <p className="orbit-card">
          The app keeps the latest sightings, stops and vehicles so it works offline. It also keeps your
          account details, points and badges, your light or dark theme, and whether you have seen the
          tour. Reports you make without signal are kept on your phone until they are sent. If you sign
          out while reports are waiting, they stay on the phone until you sign in again with the same
          account.
        </p>
      </Section>
    </Page>
  );
}
