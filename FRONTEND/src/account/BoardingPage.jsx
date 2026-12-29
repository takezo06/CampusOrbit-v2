import Page from '@/ui/Page';

/**
 * A page around SignInForm. On phones and tablets its scene is a panel in a slim column. On computers
 * the scene fills the whole page and the column stands on its left. The change is all in index.css.
 */
export default function BoardingPage({ title, intro, children }) {
  return (
    <div className="orbit-board-page">
      <Page title={title} intro={intro} narrow>{children}</Page>
    </div>
  );
}
