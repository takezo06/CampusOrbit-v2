import { FaGithub } from 'react-icons/fa6';
import { PiFacebookLogo, PiInstagramLogo, PiLinkedinLogo } from 'react-icons/pi';

const SOCIALS = [
  { key: 'instagram', label: 'Instagram', Icon: PiInstagramLogo },
  { key: 'facebook', label: 'Facebook', Icon: PiFacebookLogo },
  { key: 'linkedin', label: 'LinkedIn', Icon: PiLinkedinLogo },
  { key: 'github', label: 'GitHub', Icon: FaGithub },
];

export default function TeamCard({ photo, facePosition, name, role, bio, socials }) {
  return (
    <article className="orbit-card flex h-full flex-col gap-4">
      <div className="flex flex-wrap items-center gap-4">
        <img src={photo} alt="" width="80" height="80" loading="lazy" className={`h-20 w-20 shrink-0 rounded-full object-cover ${facePosition}`} />
        <div className="min-w-[8rem] flex-1">
          <h3 className="orbit-h3">{name}</h3>
          <p className="text-muted">{role}</p>
        </div>
      </div>
      <p className="max-w-prose">{bio}</p>
      <ul className="mt-auto flex list-none flex-wrap gap-2 p-0">
        {SOCIALS.filter(({ key }) => socials[key]).map(({ key, label, Icon }) => (
          <li key={key}>
            <a
              href={socials[key]}
              target="_blank"
              rel="noreferrer"
              aria-label={`${name} on ${label}`}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-wash text-accent hover:bg-maroon hover:text-white"
            >
              <Icon aria-hidden="true" className="h-6 w-6" />
            </a>
          </li>
        ))}
      </ul>
    </article>
  );
}
