import { useEffect, useState } from 'react';
import './App.css';
import MainPage from './components/MainPage/MainPage';
import BusinessDetail from './components/BusinessDetail/BusinessDetail';
import AccountPage from './components/AccountPage/AccountPage';
import LoginSignup from './components/LoginSignup/LoginSignup';
import BusinessHome from './components/BusinessHome/BusinessHome';
import BusinessOfferings from './components/BusinessOfferings/BusinessOfferings';

function App() {
  const [page, setPage] = useState('main');
  const [selectedBusinessId, setSelectedBusinessId] = useState(null);
  const [token, setToken] = useState(() => window.localStorage.getItem('bookingAppToken'));
  const [userType, setUserType] = useState(() => window.localStorage.getItem('bookingAppUserType'));
  const [isLoadingUser, setIsLoadingUser] = useState(false);

  useEffect(() => {
    if (token) {
      window.localStorage.setItem('bookingAppToken', token);
      if (userType) {
        window.localStorage.setItem('bookingAppUserType', userType);
      }
    } else {
      window.localStorage.removeItem('bookingAppToken');
      window.localStorage.removeItem('bookingAppUserType');
      setUserType(null);
    }
  }, [token, userType]);

  // Fetch user type when token changes and we don't have a user type yet
  useEffect(() => {
    if (token && !userType && !isLoadingUser) {
      const fetchUserType = async () => {
        setIsLoadingUser(true);
        try {
          const response = await fetch('http://localhost:8000/users/me', {
            method: 'GET',
            headers: {
              Authorization: `Bearer ${token}`,
            },
          });

          if (response.ok) {
            const userData = await response.json();
            const type = userData.is_customer ? 'customer' : 'business';
            setUserType(type);
            
            // Auto-navigate to the appropriate page
            if (type === 'business') {
              setPage('businessHome');
            } else {
              setPage('account');
            }
          } else {
            // Token is invalid, clear it
            setToken(null);
            setPage('main');
          }
        } catch (error) {
          console.error('Error fetching user type:', error);
          setToken(null);
          setPage('main');
        } finally {
          setIsLoadingUser(false);
        }
      };

      fetchUserType();
    }
  }, [token, userType, isLoadingUser]);

  const handleBusinessClick = (businessId) => {
    setSelectedBusinessId(businessId);
    setPage('business');
  };

  const handleLoginSuccess = (accessToken) => {
    setToken(accessToken);
    // Don't set page here - the useEffect will handle it after fetching user type
    // We'll show a loading state in the meantime
  };

  const handleLogout = () => {
    setToken(null);
    setUserType(null);
    setPage('main');
  };

  const handleAccountClick = () => {
    if (token) {
      if (userType === 'business') {
        setPage('businessHome');
      } else {
        setPage('account');
      }
    } else {
      setPage('login');
    }
  };

  const handleLoginClick = () => {
    setPage('login');
  };

  const handleNavigateToOfferings = () => {
    setPage('businessOfferings');
  };

  return (
    <div className="App">
      {isLoadingUser && (
        <div className="loading-overlay">
          <div className="loading-spinner"></div>
          <p>Loading your account...</p>
        </div>
      )}
      
      {!isLoadingUser && page === 'main' && (
        <MainPage
          isLoggedIn={Boolean(token)}
          onLogin={handleLoginClick}
          onLogout={handleLogout}
          onAccountClick={handleAccountClick}
          onBusinessClick={handleBusinessClick}
        />
      )}
      
      {!isLoadingUser && page === 'business' && (
        <BusinessDetail businessId={selectedBusinessId} token={token} onBack={() => setPage('main')} />
      )}
      
      {!isLoadingUser && page === 'login' && (
        <LoginSignup onLoginSuccess={handleLoginSuccess} onBack={() => setPage('main')} />
      )}
      
      {!isLoadingUser && page === 'account' && token && userType === 'customer' && (
        <AccountPage token={token} onBack={() => setPage('main')} />
      )}
      
      {!isLoadingUser && page === 'businessHome' && token && userType === 'business' && (
        <BusinessHome 
          token={token} 
          onBack={() => setPage('main')} 
          onNavigateToOfferings={handleNavigateToOfferings}
        />
      )}
      
      {!isLoadingUser && page === 'businessOfferings' && token && userType === 'business' && (
        <BusinessOfferings 
          token={token} 
          onBack={() => setPage('businessHome')}
        />
      )}
    </div>
  );
}

export default App;