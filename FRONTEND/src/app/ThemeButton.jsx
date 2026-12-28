import { FaMoon, FaSun } from 'react-icons/fa6';
import { useTheme } from '@/ui/useTheme';

export default function ThemeButton() {
  const { theme, toggle } = useTheme();
  const Icon = theme === 'dark' ? FaSun : FaMoon;

  return (
    <button
      type="button"
      className="orbit-btn orbit-btn-quiet w-11 shrink-0 !px-0"
      aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      onClick={toggle}
    >
      <Icon aria-hidden="true" className="h-5 w-5" />
    </button>
  );
}
