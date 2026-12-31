import LegalPage, { Clause, Points, TextLink } from './LegalPage';

// Keep this true: it describes API/src/session.ts, lib/db.js and every use of localStorage.
export default function CookiesPage() {
  return (
    <LegalPage title="Cookie Policy">
      <Clause title="In short">
        <p>
          We use one cookie, and only to keep you signed in. There are no advertising or tracking cookies. Because
          everything here is needed for the app to work, or remembers a choice you made, we do not show a cookie
          banner.
        </p>
      </Clause>

      <Clause title="Our cookie">
        <p>
          <strong className="font-semibold">orbit_session</strong> is set when you sign in, so that the app knows it
          is you. It lasts 180 days, or until you sign out. Guests do not get it.
        </p>
      </Clause>

      <Clause title="What is saved on your phone">
        <p>These are not cookies, but they are also kept in your browser. They let the app work without signal:</p>
        <Points>
          <li>The app itself, and the latest sightings, stops, vehicles and drivers.</li>
          <li>Your account details, points and badges, and which of them you have already seen.</li>
          <li>Reports waiting for signal. If you sign out, they stay until you sign in again with the same account.</li>
          <li>Your light or dark theme, and whether you have seen the tour.</li>
        </Points>
      </Clause>

      <Clause title="Google's cookies">
        <p>
          The sign-up and sign-in pages load Google's button, and Google may use its own cookies there. No other page
          loads anything from Google. See
          how <TextLink href="https://policies.google.com/technologies/cookies">Google uses cookies</TextLink>.
        </p>
      </Clause>

      <Clause title="How to remove them">
        <p>
          Sign out to remove our cookie. To remove everything, clear this site's data in your browser settings. Any
          report that is still waiting to be sent is then lost. If you block cookies, you can still look at sightings
          but not sign in.
        </p>
      </Clause>
    </LegalPage>
  );
}
