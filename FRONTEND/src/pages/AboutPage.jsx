import { useEffect } from 'react';
import { FaGithub } from 'react-icons/fa6';
import { SOURCE_URL } from '@/app/useSiteLinks';
import Section from '@/ui/Section';
import OrbitScene from './OrbitScene';
import TeamCard from './TeamCard';
import { TEAM } from './team';

const STORY = [
  {
    title: 'The wait',
    text: 'It started under the heat of the sun, wondering if an ikot jeep had already passed. The jeeps were moving. The information about them was standing still.',
  },
  {
    title: 'Built by three',
    text: 'Jed, Zach and Josh built the original CampusOrbit together, so that one student’s sighting could answer everyone’s question: where was the jeep last seen?',
  },
  {
    title: 'Rebuilt and led by Jed',
    text: 'After the original was finished, Jed took over as project manager and rebuilt it as open source. This version works on weak signal, and keeps a report on your phone until it can be sent.',
  },
  {
    title: 'The next stop',
    text: 'The code is free to read, fix and take to your own campus, under the MIT licence.',
  },
];

export default function AboutPage() {
  useEffect(() => {
    document.title = 'About CampusOrbit';
  }, []);

  return (
    <>
      <header className="orbit-maroon overflow-hidden">
        <div className="orbit-container grid items-center gap-x-8 gap-y-2 pb-8 pt-4 lg:grid-cols-2 lg:py-12">
          <div className="flex flex-col gap-2 lg:gap-4">
            <h1 tabIndex={-1} className="orbit-h1 lg:text-5xl">
              Bridging the gap between students and campus transport, one sighting at a time, for a more connected UPMin.
            </h1>
            <p className="text-sm text-white/80 lg:text-base">Built by three. Rebuilt and led by Jed.</p>
          </div>
          <OrbitScene team={TEAM} />
        </div>
      </header>

      <div className="orbit-container flex flex-col gap-6 py-6 md:gap-8 md:py-10">
        <Section title="How we got here">
          <ol className="orbit-card orbit-route">
            {STORY.map(({ title, text }) => (
              <li key={title}>
                <h3 className="orbit-h3">{title}</h3>
                <p className="max-w-prose text-muted">{text}</p>
              </li>
            ))}
          </ol>
          <a href={SOURCE_URL} target="_blank" rel="noreferrer" className="orbit-btn orbit-btn-primary self-start">
            <FaGithub aria-hidden="true" className="h-5 w-5" />
            See the code on GitHub
          </a>
        </Section>

        <Section title="The team">
          <ul className="grid list-none grid-cols-1 gap-4 p-0 md:grid-cols-2">
            {TEAM.map((member) => (
              <li key={member.name} className="min-w-0 md:first:col-span-2">
                <TeamCard {...member} />
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </>
  );
}
