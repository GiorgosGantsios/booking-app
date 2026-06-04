import React, { useMemo, useState } from 'react';
import './MainPage.css';

const businessData = [
  {
    id: 1,
    name: 'Bluebird Studio',
    category: 'Hair Salon',
    rating: 4.9,
    location: 'Downtown',
    description: 'Modern hair styling and beauty treatments.',
  },
  {
    id: 2,
    name: 'Maple Wellness',
    category: 'Spa & Massage',
    rating: 4.8,
    location: 'Uptown',
    description: 'Relaxing massage, facials, and wellness packages.',
  },
  {
    id: 3,
    name: 'Peak Fitness',
    category: 'Gym',
    rating: 4.7,
    location: 'Riverside',
    description: 'Personal training and group workout classes.',
  },
  {
    id: 4,
    name: 'Petal Cafe',
    category: 'Coffee & Co-working',
    rating: 4.6,
    location: 'Midtown',
    description: 'Cozy cafe with booking for events and meetings.',
  },
  {
    id: 5,
    name: 'Canvas Creative',
    category: 'Art Studio',
    rating: 4.9,
    location: 'Old Town',
    description: 'Workshops, classes, and creative sessions.',
  },
  {
    id: 6,
    name: 'Glow Dental',
    category: 'Dentist',
    rating: 4.8,
    location: 'City Center',
    description: 'Quick appointments for cleanings and checkups.',
  },
];

const MainPage = ({ onBusinessClick, onAccountClick }) => {
  const [searchTerm, setSearchTerm] = useState('');

  const filteredBusinesses = useMemo(
    () =>
      businessData.filter((business) => {
        const lowerSearch = searchTerm.toLowerCase();
        return (
          business.name.toLowerCase().includes(lowerSearch) ||
          business.category.toLowerCase().includes(lowerSearch) ||
          business.location.toLowerCase().includes(lowerSearch) ||
          business.description.toLowerCase().includes(lowerSearch)
        );
      }),
    [searchTerm]
  );

  const handleViewOffering = (businessId) => {
    if (onBusinessClick) {
      onBusinessClick(businessId);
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
          <div className="page-count">{businessData.length} businesses</div>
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
            {filteredBusinesses.map((business) => (
              <article className="business-card" key={business.id}>
                <div className="business-card-content">
                  <div className="business-card-top">
                    <div className="business-name">{business.name}</div>
                    <span className="business-badge">{business.category}</span>
                  </div>
                  <p className="business-description">{business.description}</p>
                  <div className="business-meta">
                    <span>{business.location}</span>
                    <span>⭐ {business.rating}</span>
                  </div>
                </div>
                <button type="button" className="business-action-button" onClick={() => handleViewOffering(business.id)}>
                  View offering
                </button>
              </article>
            ))}
          </div>

          <aside className="sidebar-panel">
            <div className="sidebar-card">
              <div className="sidebar-title">Your account</div>
              <p className="sidebar-text">Keep your bookings, favorites, and profile all in one place. We'll add your account page next.</p>
              <button type="button" className="account-button" onClick={onAccountClick}>
                Go to account
              </button>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};

export default MainPage;
