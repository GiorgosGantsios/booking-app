import React, { useEffect, useMemo, useState } from 'react';
import './MainPage.css';

const API_BASE_URL = process.env.REACT_APP_API_BASE_URL || 'http://localhost:8000';

const MainPage = ({ isLoggedIn, onLogin, onLogout, onBusinessClick, onAccountClick }) => {
  const [businessData, setBusinessData] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchBusinesses = async () => {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch(`${API_BASE_URL}/business`);
        if (!response.ok) {
          const body = await response.json();
          throw new Error(body.detail || 'Unable to load businesses');
        }
        const data = await response.json();
        setBusinessData(data);
      } catch (err) {
        setError(err.message || 'Unable to load businesses');
      } finally {
        setLoading(false);
      }
    };

    fetchBusinesses();
  }, []);

  const filteredBusinesses = useMemo(
    () =>
      businessData.filter((business) => {
        const lowerSearch = searchTerm.toLowerCase();
        const name = business.business_name?.toLowerCase() || '';
        const location = business.location?.toLowerCase() || '';
        const description = business.description?.toLowerCase() || '';
        return (
          name.includes(lowerSearch) ||
          location.includes(lowerSearch) ||
          description.includes(lowerSearch)
        );
      }),
    [searchTerm, businessData]
  );

  const handleViewOffering = (businessId) => {
    if (onBusinessClick) {
      onBusinessClick(businessId);
    }
  };

  const handleAuthClick = () => {
    if (isLoggedIn) {
      if (window.confirm('Are you sure you want to log out?')) {
        onLogout?.();
      }
    } else {
      onLogin?.();
    }
  };

  return (
    <div className="main-page-container">
      <div className="main-page-card">
        <div className="page-header">
          <div>
            <div className="page-title">Find your next service</div>
            <div className="page-subtitle">Browse businesses, compare offerings, and book instantly.</div>
          </div>
          <div className="page-header-right">
            <div className="page-count">{businessData.length} businesses</div>
            <button type="button" className="auth-button" onClick={handleAuthClick}>
              {isLoggedIn ? 'Log out' : 'Login'}
            </button>
          </div>
        </div>

        <div className="search-bar-wrapper">
          <input
            className="search-input"
            type="search"
            placeholder="Search by business, category, or location"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
          />
        </div>

        <div className="page-content">
          <div className="business-grid">
            {loading ? (
              <div className="loading-message">Loading businesses...</div>
            ) : error ? (
              <div className="error-message">{error}</div>
            ) : filteredBusinesses.length === 0 ? (
              <div className="empty-message">No businesses found.</div>
            ) : (
              filteredBusinesses.map((business) => (
                <article className="business-card" key={business.id}>
                  <div className="business-card-content">
                    <div className="business-card-top">
                      <div className="business-name">{business.business_name}</div>
                      <span className="business-badge">{business.business_email || 'Business'}</span>
                    </div>
                    <p className="business-description">{business.description}</p>
                    <div className="business-meta">
                      <span>{business.location}</span>
                      <span>⭐ 4.5</span>
                    </div>
                  </div>
                  <button type="button" className="business-action-button" onClick={() => handleViewOffering(business.id)}>
                    View offering
                  </button>
                </article>
              ))
            )}
          </div>

          <aside className="sidebar-panel">
            <div className="sidebar-card">
              <div className="sidebar-title">Your account</div>
              <p className="sidebar-text">Keep your bookings, favorites, and profile all in one place. We'll add your account page next.</p>
              <button type="button" className="account-button" onClick={onAccountClick}>
                {isLoggedIn ? 'Go to account' : 'Login to account'}
              </button>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};

export default MainPage;
