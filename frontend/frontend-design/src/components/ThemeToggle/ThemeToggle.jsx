import { useTheme } from '../../context/ThemeContext';
import './ThemeToggle.css';

const SunIcon = () => (
  <svg viewBox="0 0 20 20" aria-hidden="true">
    <circle cx="10" cy="10" r="3.5" />
    <path d="M10 1.5v2M10 16.5v2M1.5 10h2M16.5 10h2M4 4l1.4 1.4M14.6 14.6L16 16M4 16l1.4-1.4M14.6 5.4L16 4" />
  </svg>
);

const MoonIcon = () => (
  <svg viewBox="0 0 20 20" aria-hidden="true">
    <path d="M16.5 12.2A7 7 0 0 1 7.8 3.5a7 7 0 1 0 8.7 8.7z" />
  </svg>
);

// `inline` renders the toggle as a plain icon button inside a top bar; without
// it the toggle floats in the window corner (the business-owner screens).
const ThemeToggle = ({ inline = false }) => {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';
  const label = isDark ? 'Switch to light theme' : 'Switch to dark theme';

  return (
    <button
      type="button"
      className={inline ? 'theme-toggle theme-toggle-inline' : 'theme-toggle'}
      onClick={toggleTheme}
      aria-label={label}
      title={label}
    >
      {isDark ? <SunIcon /> : <MoonIcon />}
    </button>
  );
};

export default ThemeToggle;
