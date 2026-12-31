import { useEffect } from 'react';
import { FaGithub } from 'react-icons/fa6';
import { SOURCE_URL } from '@/app/useSiteLinks';
import Reveal from '@/ui/Reveal';
import Section from '@/ui/Section';
import { Bone, SectionBones } from '@/ui/Skeleton';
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

/** The story and the team. */
function AboutBones() {
  return (
    <>
      <SectionBones>
        <div className="orbit-card flex flex-col gap-6">
          {STORY.map(({ title }) => (
            <div key={title} className="flex gap-4">
              <Bone className="w-4 shrink-0 !rounded-full" />
              <div className="flex-1">
                <Bone className="w-2/5" />
                <Bone className="mt-3 w-full max-w-prose" />
                <Bone className="mt-2 w-3/4 max-w-prose" />
              </div>
            </div>
          ))}
        </div>
      </SectionBones>
      <SectionBones>
        <div className="orbit-team">
          {TEAM.map(({ name }) => <Bone key={name} className="!my-0 !h-96 !rounded-card" />)}
        </div>
      </SectionBones>
    </>
  );
}

export default function AboutPage() {
  useEffect(() => {
    document.title = 'About CampusOrbit';
  }, []);

  return (
    <>
      <header className="orbit-maroon overflow-hidden">
        <div className="orbit-container grid items-center gap-x-8 gap-y-2 pb-8 pt-4 lg:grid-cols-2 lg:py-12">
          <div className="flex flex-col gap-2 lg:gap-4">
            <h1 tabIndex={-1} className="orbit-hero">We spot jeeps for each other.</h1>
            <p className="max-w-prose">See where UP Mindanao’s ikot jeeps were last seen, even on weak signal.</p>
          </div>
          <OrbitScene team={TEAM} />
        </div>
      </header>

      <div className="orbit-container py-6 md:py-10">
        <Reveal label="Loading the story…" page="about" skeleton={<AboutBones />}>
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
            <ul className="orbit-team">
              {TEAM.map((member) => (
                <li key={member.name} className="min-w-0">
                  <TeamCard {...member} />
                </li>
              ))}
            </ul>
          </Section>
        </Reveal>
      </div>
    </>
  );
}
