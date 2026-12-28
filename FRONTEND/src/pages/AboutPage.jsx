import jedPhoto from '@/assets/jed.webp';
import joshPhoto from '@/assets/josh.webp';
import zachPhoto from '@/assets/zach.webp';
import Page from '@/ui/Page';
import Section from '@/ui/Section';
import AboutIdCard from './AboutIdCard';

// Bios and links are copied word for word. Change them only with the team.
const TEAM = [
  {
    name: "Jed",
    role: "Frontend & UI/UX Developer",
    bio: "Jed Zephan N. Somera is a Computer Science freshman and AWS Cloud Club Security lead who balances the pursuit of physical hypertrophy with the aggressive debugging of stateless JWT systems. When he isn't simulating multi-bit subtractors or manifesting 'modern brutalist' web layouts, he can be found hydrating with enough electrolytes to survive a segmentation fault. He firmly believes that if your existence isn't documented in a README, you are likely just a collective hallucination or a rogue PostgreSQL query.",
    photo: jedPhoto,
    socials: {
      instagram: "https://www.instagram.com/06_zzz.z/",
      facebook: "https://www.facebook.com/zzz.zephan",
      linkedin: "https://www.linkedin.com/in/jed-somera/",
      github: "https://github.com/takezo06",
    },
  },
  {
    name: "Zach",
    role: "Backend Developer",
    bio: "Zach doesn't 'write code'—he manifest digital hallucinations that eventually stop screaming if he offers enough caffeine to the MySQL gods. While most developers strive for 'scalability' and 'clean architecture,' He operates exclusively in a state of high-functioning panic, building interfaces that are held together by sheer willpower and a single !important tag he's too afraid to delete. He specializes in creating websites that work perfectly on my machine and nowhere else in the known multiverse. His development process is 10% logic, 90% arguing with a linter that hates his soul, and a sprinkle of 'cursed' features that would make a UX designer weep",
    photo: zachPhoto,
    socials: {
      instagram: "https://www.instagram.com/tia.zach/",
      facebook: "https://www.facebook.com/zach.enrico.3",
      linkedin: "https://www.linkedin.com/in/zach-tia-36796737b/",
      github: "https://github.com/zachenricotia-design",
    },
  },
  {
    name: "Josh",
    role: "Backend Developer",
    bio: "Joshua Papica is a relentlessly curious developer who treats software like a puzzle to dissect and master. He thrives on experimentation, late-night ideas, and pushing systems to their limits. His coding style is chaotic but effective—sometimes unpredictable, often brilliant—and he has a talent for understanding APIs and complex systems faster than most. Behind the humor and “final_final_v3” energy is someone who builds creatively, solves problems instinctively, and is equally dangerous and valuable around production systems.",
    photo: joshPhoto,
    photoPosition: 'object-[50%_45%]', // His face is in the middle of a tall photo
    socials: {
      instagram: "https://www.instagram.com/joshuayacob/",
      facebook: "https://www.facebook.com/joshuayacobpapica19",
      linkedin: "https://www.linkedin.com/in/joshuapapica/",
      github: "https://github.com/yacobpapica-oss",
    },
  },
];

export default function AboutPage() {
  return (
    <Page
      title="About CampusOrbit"
      intro="Meet the developers behind Orbit—a collective of UPMin students dedicated to digitalizing campus transit through crowdsourced data and modern engineering."
    >
      <Section title="Why we built it">
        <div className="orbit-card">
          <div className="flex max-w-prose flex-col gap-4">
            <p>
              It started with a common frustration: standing under the heat of the sun,
              wondering if an Ikot jeep had already passed or if the TODA line was simply
              too long to wait for.
            </p>
            <p>
              As students, we realized that while campus transport was moving, the
              information about it was standing still. We saw an opportunity to bridge this
              gap using the power of the community.
            </p>
            <p>
              Orbit was built to turn every student into a navigator. By crowdsourcing
              sighting data, we've transformed the "wait and see" approach into a
              data-driven command center for campus mobility.
            </p>
          </div>
        </div>
      </Section>

      <Section title="The team">
        <ul className="grid list-none grid-cols-1 gap-4 p-0 lg:grid-cols-3">
          {TEAM.map((member) => (
            <li key={member.name} className="min-w-0">
              <AboutIdCard {...member} />
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Our mission">
        <div className="orbit-card">
          <p className="max-w-prose">
            Orbit was conceived to bridge the gap between students and campus transport.
            By providing a platform for real-time sightings, we aim to foster a
            more connected UPMin community.
          </p>
        </div>
      </Section>
    </Page>
  );
}
