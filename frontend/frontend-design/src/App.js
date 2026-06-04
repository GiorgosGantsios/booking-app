import { useState } from 'react';
import './App.css';
import MainPage from './components/MainPage/MainPage';
import BusinessDetail from './components/BusinessDetail/BusinessDetail';
import AccountPage from './components/AccountPage/AccountPage';

function App() {
  const [page, setPage] = useState('main');
  const [selectedBusinessId, setSelectedBusinessId] = useState(null);

  const handleBusinessClick = (businessId) => {
    setSelectedBusinessId(businessId);
    setPage('business');
  };

  return (
    <div className="App">
      {page === 'main' && (
        <MainPage onAccountClick={() => setPage('account')} onBusinessClick={handleBusinessClick} />
      )}
      {page === 'business' && (
        <BusinessDetail businessId={selectedBusinessId} onBack={() => setPage('main')} />
      )}
      {page === 'account' && (
        <AccountPage onBack={() => setPage('main')} />
      )}
    </div>
  );
}

export default App;
