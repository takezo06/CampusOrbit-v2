/**
 * Holds the place of something that is loading, in its shape, so the page does not jump when it comes.
 * It stays invisible for the first moment (shared.css), because what is saved on the phone is there almost at once.
 * Use Reveal.jsx instead where the skeleton should slide away when the content comes.
 * label: what screen readers hear; children: Bones, inside the same cards and rows as the real thing
 */
export default function Skeleton({ label, children }) {
  return (
    <div className="orbit-skeleton">
      <p role="status" className="sr-only">{label}</p>
      <div aria-hidden="true">{children}</div>
    </div>
  );
}

/** One grey shape. className sets its size. The default height and margin add up to a line of text. */
export const Bone = ({ className = '' }) => <span className={`orbit-bone ${className}`} />;

const WIDTHS = ['w-1/2', 'w-2/5', 'w-3/5'];

/** The shapes of a list whose entries have a title and, unless lines is 1, a line under it. */
export function RowBones({ count = 4, lines = 2 }) {
  return (
    <div className="orbit-list">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="orbit-row">
          <Bone className={WIDTHS[index % WIDTHS.length]} />
          {lines > 1 && <Bone className="mt-3 w-3/4" />}
        </div>
      ))}
    </div>
  );
}

/** The shapes of a Section: its heading, and children under it. */
export function SectionBones({ children }) {
  return (
    <div className="flex flex-col gap-4">
      <Bone className="!h-6 w-40" />
      {children}
    </div>
  );
}

/** RowBones as a skeleton of their own. */
export const SkeletonRows = ({ label, ...rows }) => <Skeleton label={label}><RowBones {...rows} /></Skeleton>;
