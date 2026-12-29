import { FaGithub } from 'react-icons/fa6';
import { PiFacebookLogo, PiInstagramLogo, PiLinkedinLogo } from 'react-icons/pi';

const SOCIALS = [
  { key: 'instagram', label: 'Instagram', Icon: PiInstagramLogo },
  { key: 'facebook', label: 'Facebook', Icon: PiFacebookLogo },
  { key: 'linkedin', label: 'LinkedIn', Icon: PiLinkedinLogo },
  { key: 'github', label: 'GitHub', Icon: FaGithub },
];

/** A poster: the photo fades into the maroon card, with the name across it. */
export default function TeamCard({ photo, posterPosition = 'object-top', name, role, bio, socials }) {
  return (
    <article className="orbit-poster orbit-maroon">
      <div className="orbit-poster-photo">
        <img src={photo} alt="" width="480" height="600" loading="lazy" className={posterPosition} />
      </div>
      <div className="orbit-poster-text">
        <h3 className="orbit-hero">{name}</h3>
        <p className="font-semibold">{role}</p>
        <p className="max-w-prose pt-2">{bio}</p>
        <ul className="mt-auto flex list-none flex-wrap gap-2 p-0 pt-4">
          {SOCIALS.filter(({ key }) => socials[key]).map(({ key, label, Icon }) => (
            <li key={key}>
              <a
                href={socials[key]}
                target="_blank"
                rel="noreferrer"
                aria-label={`${name} on ${label}`}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 hover:bg-white hover:text-maroon"
              >
                <Icon aria-hidden="true" className="h-6 w-6" />
              </a>
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
}
