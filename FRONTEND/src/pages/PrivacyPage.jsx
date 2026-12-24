import { EMAIL_DOMAIN } from '@shared/rules';

export default function PrivacyPage() {
  return (
    <div className="orbit-container flex max-w-[800px] flex-col gap-8 py-10 md:py-14">
      <h1 className="orbit-h1">Privacy</h1>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-bold text-maroon">What we store</h2>
        <p>
          When you sign in with your @{EMAIL_DOMAIN} Google account, we store your name, your UP email
          address, and the reports and confirmations you make. Viewing sightings needs no account.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-bold text-maroon">Who sees names</h2>
        <p>
          The leaderboard shows signed-in students as first name and last initial. Admins can see
          full details so they can check reports. Public pages show no names, emails or account ids.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-bold text-maroon">What is saved on your phone</h2>
        <p>
          The app keeps the latest sightings, stops and vehicles so it works offline. Reports you make
          without signal are kept on your phone until they are sent. If you sign out while reports
          are waiting, they stay on the phone until you sign in again with the same account.
        </p>
      </section>
    </div>
  );
}
