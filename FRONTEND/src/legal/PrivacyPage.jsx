import { EMAIL_DOMAIN } from '@shared/rules';
import LegalPage, { Clause, Contact, Points, TextLink } from './LegalPage';

// Keep this true: it describes API/migrations, API/src/accounts.ts and lib/db.js.
export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy">
      <Clause title="Who we are">
        <p>
          CampusOrbit is a student project by Jed Zephan N. Somera, Zach Tia and Joshua Papica at UP Mindanao. We
          decide how your data is used here, and we follow the Data Privacy Act of 2012 (Republic Act 10173) of the
          Philippines. CampusOrbit is not an official service of the University of the Philippines.
        </p>
        <p>For any question or request about your data, <Contact />.</p>
      </Clause>

      <Clause title="What we collect">
        <p>You can look at sightings without an account. When you sign in with your @{EMAIL_DOMAIN} Google account, we store:</p>
        <Points>
          <li>Your name, your UP email address and the ID Google gives your account. We never see your password.</li>
          <li>The sightings you report: the vehicle, stop, time and note.</li>
          <li>The sightings you confirm, and the points all of these earn.</li>
          <li>The drivers you rate: the stars, what you liked, your comment and when you last changed it.</li>
          <li>When you joined and signed in, and whether an admin suspended your account.</li>
        </Points>
        <p>
          We do not read your phone's location. But a report says that you were near a stop at a certain time, so we
          treat it as private and never show who made it to other students.
        </p>
      </Clause>

      <Clause title="If you are a driver">
        <p>
          We show a driver only after they agree. We store the nickname they choose, the jeep they drive and, if they
          want one, a photo. We do not ask for a full name, phone number or licence.
        </p>
        <p>
          Everyone can see these, with the ratings and comments students give. If you are a driver and want something
          corrected or hidden, or no longer want to be listed, <Contact />. When we remove a driver, their nickname,
          photo and ratings are deleted.
        </p>
      </Clause>

      <Clause title="Why we use it">
        <Points>
          <li>To run your account, reports, ratings, points and the leaderboard. You agree to this when you sign up, and you can take it back by deleting your account.</li>
          <li>To show who drives each jeep, and how students find the ride. Drivers agree to this before we add them.</li>
          <li>To keep out false reports and misuse. This is our legitimate interest, and that of the students who rely on the sightings.</li>
          <li>To follow the law, when it requires us to keep or share something.</li>
        </Points>
        <p>We do not sell your data, show ads, track you on other websites or build profiles for anyone else.</p>
      </Clause>

      <Clause title="Who can see it">
        <Points>
          <li>Everyone sees sightings with their notes, but never who reported or confirmed them. Do not write names or other personal details in a note.</li>
          <li>Everyone sees driver ratings with their comments and the month, but never who wrote them.</li>
          <li>Signed-in students see the leaderboard: first name, last initial, level and rank of the top 10. It is updated once a day, so it does not show who has just reported.</li>
          <li>Admins see names, email addresses, and who made each report and rating, so they can check them.</li>
        </Points>
      </Clause>

      <Clause title="Companies that help us">
        <Points>
          <li>
            Cloudflare runs the website and stores the database. It handles your IP address and basic details of your
            browser to deliver and protect the site. See
            its <TextLink href="https://www.cloudflare.com/privacypolicy/">privacy policy</TextLink>.
          </li>
          <li>
            Google signs you in. It learns that you opened our sign-in page and used its button. See
            its <TextLink href="https://policies.google.com/privacy">privacy policy</TextLink>.
          </li>
        </Points>
        <p>Both may handle data on computers outside the Philippines.</p>
      </Clause>

      <Clause title="How long we keep it">
        <Points>
          <li>Your account details stay until you delete your account.</li>
          <li>A sign-in ends after 180 days, or when you sign out.</li>
          <li>Sightings stay as a record of when jeeps pass. After you delete your account they no longer carry your name or notes.</li>
          <li>Your ratings stay until the driver is removed. After you delete your account, the stars and what you liked stay without your name, and your comments are erased.</li>
          <li>Deleted data can remain in database backups for a limited time before it is gone from there too.</li>
        </Points>
      </Clause>

      <Clause title="Your rights">
        <p>Under the Data Privacy Act you can:</p>
        <Points>
          <li>Know what we hold about you, and get a copy.</li>
          <li>Have mistakes corrected. Your name and email come from Google and update each time you sign in.</li>
          <li>Object to how we use your data, or take back your consent.</li>
          <li>Have your data deleted or blocked.</li>
          <li>Claim compensation if you are harmed by wrong or unlawful use of your data.</li>
          <li>Complain to the <TextLink href="https://privacy.gov.ph">National Privacy Commission</TextLink>.</li>
        </Points>
        <p>
          To delete your account, choose “Delete my account” at the end
          of <TextLink to="/dashboard">My account</TextLink>. For anything else, or if you cannot sign in, <Contact />.
        </p>
      </Clause>

      <Clause title="How we protect it">
        <p>
          Connections are encrypted, only a scrambled copy of your sign-in key is stored, and only admins can open
          the admin pages. No system is perfectly safe. If a leak puts you at real risk, we will tell you and the
          National Privacy Commission as the law requires.
        </p>
      </Clause>

      <Clause title="If you are under 18">
        <p>Ask a parent or guardian to read this with you, and sign up only if they agree.</p>
      </Clause>

      <Clause title="Changes">
        <p>When this policy changes, we update this page and the date at the top.</p>
      </Clause>
    </LegalPage>
  );
}
