import { Fragment } from 'react';

/** Lets a long name such as "CHSS/Admin" wrap after its slash instead of in the middle of a word. */
export const wrapAtSlash = (text) =>
  text.split('/').map((part, index) => <Fragment key={index}>{index > 0 && <>/<wbr /></>}{part}</Fragment>);
