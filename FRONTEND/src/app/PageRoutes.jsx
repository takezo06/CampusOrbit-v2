import { Routes } from 'react-router-dom';
import { useShownLocation } from './useShownLocation';

/** <Routes> that slides from one page to the next. Links, redirects and Back need nothing special. */
export default function PageRoutes({ children }) {
  return <Routes location={useShownLocation()}>{children}</Routes>;
}
