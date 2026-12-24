/** A page with its heading. */
export default function Page({ title, children }) {
  return (
    <section className="orbit-container flex flex-col gap-8 py-8">
      <h1 className="orbit-h1">{title}</h1>
      {children}
    </section>
  );
}
