import { useEffect, useState } from 'react';
import './App.css';
import MainPage from './components/MainPage/MainPage';
import BusinessDetail from './components/BusinessDetail/BusinessDetail';
import AccountPage from './components/AccountPage/AccountPage';
import LoginSignup from './components/LoginSignup/LoginSignup';

function App() {
  const [page, setPage] = useState('main');
  const [selectedBusinessId, setSelectedBusinessId] = useState(null);
  const [token, setToken] = useState(() => window.localStorage.getItem('bookingAppToken'));

  useEffect(() => {
    if (token) {
      window.localStorage.setItem('bookingAppToken', token);
    } else {
      window.localStorage.removeItem('bookingAppToken');
    }
  }, [token]);

  const handleBusinessClick = (businessId) => {
    setSelectedBusinessId(businessId);
    setPage('business');
  };

  const handleLoginSuccess = (accessToken) => {
    setToken(accessToken);
    setPage('account');
  };

  const handleLogout = () => {
    setToken(null);
    setPage('main');
  };

  const handleAccountClick = () => {
    if (token) {
      setPage('account');
    } else {
      setPage('login');
    }
  };

  const handleLoginClick = () => {
    setPage('login');
  };

  return (
    <div className="App">
      {page === 'main' && (
        <MainPage
          isLoggedIn={Boolean(token)}
          onLogin={handleLoginClick}
          onLogout={handleLogout}
          onAccountClick={handleAccountClick}
          onBusinessClick={handleBusinessClick}
        />
      )}
      {page === 'business' && (
        <BusinessDetail businessId={selectedBusinessId} token={token} onBack={() => setPage('main')} />
      )}
      {page === 'login' && (
        <LoginSignup onLoginSuccess={handleLoginSuccess} onBack={() => setPage('main')} />
      )}
      {page === 'account' && token && (
        <AccountPage token={token} onBack={() => setPage('main')} />
      )}
    </div>
  );
}

export default App;
