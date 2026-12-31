import { PiMoon, PiSun } from 'react-icons/pi';
import { useTheme } from '@/ui/useTheme';

export default function ThemeButton() {
  const { theme, toggle } = useTheme();
  const Icon = theme === 'dark' ? PiSun : PiMoon;

  return (
    <button
      type="button"
      className="orbit-btn orbit-btn-quiet w-11 shrink-0 !px-0"
      aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      onClick={(event) => toggle(event.currentTarget)}
    >
      <Icon aria-hidden="true" className="h-6 w-6" />
    </button>
  );
}
