import { Link } from 'react-router-dom';
import Page from '@/ui/Page';
import Section from '@/ui/Section';
import { CONTACT_EMAIL, LAST_UPDATED } from './contact';

const linkClass = 'font-semibold text-accent underline underline-offset-4';

const PAGES = [
  { to: '/privacy', label: 'Privacy Policy' },
  { to: '/cookies', label: 'Cookie Policy' },
  { to: '/terms', label: 'Terms of Use' },
];

/** One of the legal pages, with links to the other two at its end. */
export default function LegalPage({ title, children }) {
  return (
    <Page title={title} intro={`Last updated ${LAST_UPDATED}`} narrow>
      {children}
      <nav aria-label="Legal pages" className="flex flex-wrap gap-x-6">
        {PAGES.filter(({ label }) => label !== title).map(({ to, label }) => (
          <Link key={to} to={to} className={`inline-flex min-h-11 items-center ${linkClass}`}>{label}</Link>
        ))}
      </nav>
    </Page>
  );
}

/** A section whose text sits on one card. */
export function Clause({ title, children }) {
  return (
    <Section title={title}>
      <div className="orbit-card flex flex-col gap-3">{children}</div>
    </Section>
  );
}

export const Points = ({ children }) => <ul className="flex list-disc flex-col gap-2 pl-5">{children}</ul>;

/** A link in the text, to a page of the app or, with href, to another website. */
export function TextLink({ to, href, children }) {
  if (to) return <Link to={to} className={linkClass}>{children}</Link>;
  return <a href={href} target="_blank" rel="noreferrer" className={linkClass}>{children}</a>;
}

/** How to reach the team, to finish a sentence such as "To ask a question, …". */
export function Contact() {
  if (CONTACT_EMAIL) {
    return <>email <a href={`mailto:${CONTACT_EMAIL}`} className={linkClass}>{CONTACT_EMAIL}</a></>;
  }
  return <>send Jed, who leads the project, a private message through the links on <TextLink to="/about">About</TextLink></>;
}
