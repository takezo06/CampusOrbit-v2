import { EMAIL_DOMAIN } from '@shared/rules';
import { SOURCE_URL } from '@/app/useSiteLinks';
import LegalPage, { Clause, Contact, Points, TextLink } from './LegalPage';

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Use">
      <Clause title="About these terms">
        <p>
          These terms are between you and the students who run CampusOrbit: Jed Zephan N. Somera, Zach Tia and Joshua
          Papica. By using CampusOrbit you agree to them. If you do not agree, please do not use it.
        </p>
        <p>
          CampusOrbit is a student project. It is not an official service of the University of the Philippines, and
          it is not run by the jeepney drivers or operators.
        </p>
      </Clause>

      <Clause title="Sightings are not a schedule">
        <p>
          Students report what they saw. A sighting can be late, wrong or out of date, and a jeep may have moved on.
          Do not rely on CampusOrbit alone when being on time matters, and never use it in an emergency.
        </p>
        <p>Watch the road first. Report only when it is safe to use your phone, and never while driving.</p>
      </Clause>

      <Clause title="Ratings are opinions">
        <p>
          Ratings and comments about drivers are what students think, not what we think. We do not check whether
          someone took the ride they rate.
        </p>
      </Clause>

      <Clause title="Your account">
        <Points>
          <li>You need your own @{EMAIL_DOMAIN} Google account to report or confirm sightings, or to rate drivers.</li>
          <li>If you are under 18, you need the permission of a parent or guardian.</li>
          <li>You can delete your account at any time in <TextLink to="/dashboard">My account</TextLink>.</li>
        </Points>
      </Clause>

      <Clause title="Fair use">
        <p>Please do not:</p>
        <Points>
          <li>Report or confirm something you did not see.</li>
          <li>Rate a driver you have not ridden with.</li>
          <li>Write anything insulting, unlawful or private about someone in a note or comment.</li>
          <li>Use sightings to follow or bother a driver or anyone else.</li>
          <li>Use another person's account, automate reports, or try to break or overload the app.</li>
        </Points>
        <p>
          Admins can hide sightings and reviews, and suspend accounts that break these rules. If you think that was a
          mistake, <Contact />.
        </p>
      </Clause>

      <Clause title="Points and badges">
        <p>Points, levels and badges are only for fun. They have no money value and cannot be exchanged.</p>
      </Clause>

      <Clause title="What belongs to whom">
        <p>
          What you write stays yours. You let us store it and show it in CampusOrbit without your name, for as long
          as the sighting or rating is kept.
        </p>
        <p>
          The code is open source under the <TextLink href={`${SOURCE_URL}/blob/main/LICENSE`}>MIT licence</TextLink>.
          That does not cover the team's photos.
        </p>
      </Clause>

      <Clause title="No guarantee">
        <p>
          CampusOrbit is free and offered as it is. It may stop, change or lose data at any time. As far as the law
          allows, we are not responsible for losses from using it, such as a missed ride or class. Nothing here takes
          away rights that the law gives you.
        </p>
      </Clause>

      <Clause title="Changes and law">
        <p>
          When these terms change, we update this page and the date at the top. By continuing to use CampusOrbit you
          accept the new terms. The laws of the Philippines apply.
        </p>
        <p>For questions about these terms, <Contact />.</p>
      </Clause>
    </LegalPage>
  );
}
