import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import './App.css';
import MainPage from './components/MainPage/MainPage';
import BusinessDetail from './components/BusinessDetail/BusinessDetail';
import AccountPage from './components/AccountPage/AccountPage';
import LoginSignup from './components/LoginSignup/LoginSignup';
import BusinessHome from './components/BusinessHome/BusinessHome';
import BusinessOfferings from './components/BusinessOfferings/BusinessOfferings';
import BusinessAvailability from './components/BusinessAvailability/BusinessAvailability';
import BusinessStaff from './components/BusinessStaff/BusinessStaff';
import BusinessAnalytics from './components/BusinessAnalytics/BusinessAnalytics';
import CreateBusinessForm from './components/CreateBusinessForm/CreateBusinessForm';
import { AppProvider, useAppContext } from './context/AppContext';
import { ThemeProvider } from './context/ThemeContext';
import ThemeToggle from './components/ThemeToggle/ThemeToggle';

// Every business-owner screen shares the same tab bar + "create business" trigger,
// just pointed at real URLs now instead of a `page` string.
const useBusinessNav = () => {
  const navigate = useNavigate();
  const { setShowCreateBusinessModal } = useAppContext();
  return {
    onNavigateToDashboard: () => navigate('/business-owner'),
    onNavigateToOfferings: () => navigate('/business-owner/offerings'),
    onNavigateToAvailability: () => navigate('/business-owner/availability'),
    onNavigateToStaff: () => navigate('/business-owner/staff'),
    onNavigateToAnalytics: () => navigate('/business-owner/analytics'),
    onCreateNewBusiness: () => setShowCreateBusinessModal(true),
  };
};

const RequireBusinessUser = ({ children }) => {
  const { token, userType, isLoadingUser } = useAppContext();
  if (isLoadingUser) return null;
  if (!token) return <Navigate to="/login" replace />;
  if (userType !== 'business') return <Navigate to="/account" replace />;
  return children;
};

const RequireCustomer = ({ children }) => {
  const { token, userType, isLoadingUser } = useAppContext();
  if (isLoadingUser) return null;
  if (!token) return <Navigate to="/login" replace />;
  if (userType === 'business') return <Navigate to="/business-owner" replace />;
  return children;
};

const BusinessDetailRoute = () => {
  const { businessId } = useParams();
  const { token } = useAppContext();
  return <BusinessDetail businessId={Number(businessId)} token={token} />;
};

const LoginRoute = () => {
  const navigate = useNavigate();
  const { token, userType, setToken } = useAppContext();

  // Once login resolves who the user is, land them on the right home screen.
  useEffect(() => {
    if (token && userType) {
      navigate(userType === 'business' ? '/business-owner' : '/account', { replace: true });
    }
  }, [token, userType, navigate]);

  return <LoginSignup onLoginSuccess={setToken} />;
};

const AccountPageRoute = () => {
  const navigate = useNavigate();
  const { token } = useAppContext();
  return <AccountPage token={token} onBack={() => navigate('/')} />;
};

const BusinessHomeRoute = () => {
  const navigate = useNavigate();
  const nav = useBusinessNav();
  return <BusinessHome onBack={() => navigate('/')} {...nav} />;
};

const BusinessOfferingsRoute = () => {
  const nav = useBusinessNav();
  return <BusinessOfferings onBack={nav.onNavigateToDashboard} {...nav} />;
};

const BusinessAvailabilityRoute = () => {
  const nav = useBusinessNav();
  return <BusinessAvailability onBack={nav.onNavigateToDashboard} {...nav} />;
};

const BusinessStaffRoute = () => {
  const nav = useBusinessNav();
  return <BusinessStaff onBack={nav.onNavigateToDashboard} {...nav} />;
};

const BusinessAnalyticsRoute = () => {
  const nav = useBusinessNav();
  return <BusinessAnalytics onBack={nav.onNavigateToDashboard} {...nav} />;
};

const CreateBusinessModalHost = () => {
  const { token, showCreateBusinessModal, setShowCreateBusinessModal, handleBusinessCreated } = useAppContext();
  if (!showCreateBusinessModal) return null;

  return (
    <div className="create-business-overlay">
      <CreateBusinessForm
        token={token}
        heading="New business"
        subheading="Add another business to manage separately."
        submitLabel="Create business"
        onCreated={handleBusinessCreated}
        onCancel={() => setShowCreateBusinessModal(false)}
      />
    </div>
  );
};

// The customer screens carry the theme toggle in their own top bar.
const CUSTOMER_PATHS = [/^\/$/, /^\/business\/[^/]+$/, /^\/login$/];

const AppRoutes = () => {
  const { isLoadingUser } = useAppContext();
  const { pathname } = useLocation();
  const hasOwnToggle = CUSTOMER_PATHS.some((pattern) => pattern.test(pathname));

  return (
    <div className="App">
      {isLoadingUser && (
        <div className="loading-overlay">
          <div className="loading-spinner"></div>
          <p>Loading your account...</p>
        </div>
      )}

      {!isLoadingUser && (
        <Routes>
          <Route path="/" element={<MainPage />} />
          <Route path="/business/:businessId" element={<BusinessDetailRoute />} />
          <Route path="/login" element={<LoginRoute />} />
          <Route path="/account" element={<RequireCustomer><AccountPageRoute /></RequireCustomer>} />
          <Route path="/business-owner" element={<RequireBusinessUser><BusinessHomeRoute /></RequireBusinessUser>} />
          <Route path="/business-owner/offerings" element={<RequireBusinessUser><BusinessOfferingsRoute /></RequireBusinessUser>} />
          <Route path="/business-owner/availability" element={<RequireBusinessUser><BusinessAvailabilityRoute /></RequireBusinessUser>} />
          <Route path="/business-owner/staff" element={<RequireBusinessUser><BusinessStaffRoute /></RequireBusinessUser>} />
          <Route path="/business-owner/analytics" element={<RequireBusinessUser><BusinessAnalyticsRoute /></RequireBusinessUser>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      )}

      <CreateBusinessModalHost />
      {!hasOwnToggle && <ThemeToggle />}
    </div>
  );
};

function App() {
  return (
    <ThemeProvider>
      <AppProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AppProvider>
    </ThemeProvider>
  );
}

export default App;
