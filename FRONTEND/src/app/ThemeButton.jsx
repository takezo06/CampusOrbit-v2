import { PiMoon, PiSun } from 'react-icons/pi';
import { useTheme } from '@/ui/useTheme';

/** Shows the theme it switches to. The sun and the moon turn into each other, which shared.css draws. */
export default function ThemeButton() {
  const { theme, toggle } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      className="orbit-theme-button orbit-btn orbit-btn-quiet w-11 shrink-0 !px-0"
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      onClick={toggle}
    >
      <span aria-hidden="true" className="relative h-6 w-6">
        <PiSun data-active={isDark} className="orbit-theme-icon absolute inset-0 h-6 w-6" />
        <PiMoon data-active={!isDark} className="orbit-theme-icon absolute inset-0 h-6 w-6" />
      </span>
    </button>
  );
}
