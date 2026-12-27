import { FaFacebookF, FaGithub, FaInstagram, FaLinkedinIn } from 'react-icons/fa6';

const SOCIALS = [
  { key: 'instagram', label: 'Instagram', Icon: FaInstagram },
  { key: 'facebook', label: 'Facebook', Icon: FaFacebookF },
  { key: 'linkedin', label: 'LinkedIn', Icon: FaLinkedinIn },
  { key: 'github', label: 'GitHub', Icon: FaGithub },
];

export default function AboutIdCard({ photo, photoPosition = 'object-top', name, role, bio, socials }) {
  return (
    <article className="orbit-card flex h-full flex-col gap-4">
      <img src={photo} alt={name} width="480" height="224" loading="lazy" className={`h-56 w-full rounded-xl object-cover ${photoPosition}`} />
      <div>
        <h3 className="orbit-h3">{name}</h3>
        <p className="text-muted">{role}</p>
      </div>
      <p>{bio}</p>
      <ul className="mt-auto flex list-none flex-wrap gap-2 p-0">
        {SOCIALS.filter(({ key }) => socials[key]).map(({ key, label, Icon }) => (
          <li key={key}>
            <a
              href={socials[key]}
              target="_blank"
              rel="noreferrer"
              aria-label={`${name} on ${label}`}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-wash text-maroon hover:bg-fill hover:text-white"
            >
              <Icon aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
    </article>
  );
}
