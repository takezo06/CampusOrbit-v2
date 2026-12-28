import { FaFacebookF, FaGithub, FaInstagram, FaLinkedinIn } from 'react-icons/fa6';

const SOCIALS = [
  { key: 'instagram', label: 'Instagram', Icon: FaInstagram },
  { key: 'facebook', label: 'Facebook', Icon: FaFacebookF },
  { key: 'linkedin', label: 'LinkedIn', Icon: FaLinkedinIn },
  { key: 'github', label: 'GitHub', Icon: FaGithub },
];

export default function AboutIdCard({ photo, name, role, bio, socials = {} }) {
  return (
    <article className="orbit-card flex h-full flex-col gap-4">
      <img src={photo} alt={name} loading="lazy" className="h-56 w-full rounded-2xl object-cover object-top" />
      <div>
        <h3 className="text-xl font-extrabold">{name}</h3>
        <p className="font-semibold text-maroon">{role}</p>
      </div>
      <p className="text-[15px] leading-relaxed text-muted">{bio}</p>
      <ul className="mt-auto flex flex-wrap gap-2">
        {SOCIALS.filter(({ key }) => socials[key]).map(({ key, label, Icon }) => (
          <li key={key}>
            <a
              href={socials[key]}
              target="_blank"
              rel="noreferrer"
              aria-label={`${name} on ${label}`}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-line text-maroon hover:bg-maroon hover:text-white"
            >
              <Icon aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
    </article>
  );
}
