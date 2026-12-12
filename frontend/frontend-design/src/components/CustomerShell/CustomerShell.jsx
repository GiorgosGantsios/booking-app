import { Link, NavLink, useNavigate } from 'react-router-dom';

import { useAppContext } from '../../context/AppContext';
import ThemeToggle from '../ThemeToggle/ThemeToggle';
import './CustomerShell.css';

// The frame shared by the customer screens (business list, business detail,
// sign in): a plain top bar over one centred column. The customer side has
// three destinations, so there is no sidebar.
const CustomerShell = ({ children }) => {
  const navigate = useNavigate();
  const { token, userType, handleLogout } = useAppContext();

  const account =
    token && userType === 'business'
      ? { to: '/business-owner', label: 'Business dashboard' }
      : token
      ? { to: '/account', label: 'My bookings' }
      : null;

  const onLogout = () => {
    if (window.confirm('Are you sure you want to log out?')) {
      handleLogout();
      navigate('/');
    }
  };

  return (
    <div className="bk">
      <header className="bk-bar">
        <div className="bk-col bk-bar-inner">
          <Link to="/" className="bk-brand">
            <svg className="bk-mark" viewBox="0 0 20 20" aria-hidden="true">
              <rect x="2.5" y="4" width="15" height="13.5" rx="2" />
              <path d="M6.5 2v4M13.5 2v4M2.5 8.5h15" />
              <rect className="bk-mark-slot" x="10.5" y="11" width="4" height="3.5" rx="0.75" />
            </svg>
            Booking App
          </Link>

          <nav className="bk-nav" aria-label="Main">
            <NavLink to="/" end className="bk-nav-link bk-nav-home">
              Businesses
            </NavLink>
            {account && (
              <NavLink to={account.to} className="bk-nav-link">
                {account.label}
              </NavLink>
            )}
          </nav>

          <div className="bk-bar-actions">
            <ThemeToggle inline />
            {token ? (
              <button type="button" className="bk-button bk-button-ghost" onClick={onLogout}>
                Log out
              </button>
            ) : (
              <Link to="/login" className="bk-button bk-button-outline">
                Sign in
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="bk-col bk-main">{children}</main>
    </div>
  );
};

export default CustomerShell;
