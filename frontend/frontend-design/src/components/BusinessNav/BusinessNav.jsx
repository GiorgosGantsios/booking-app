import React from 'react';
import './BusinessNav.css';

const TABS = [
  { key: 'dashboard', label: 'Dashboard', handler: 'onNavigateToDashboard' },
  { key: 'offerings', label: 'Offerings', handler: 'onNavigateToOfferings' },
  { key: 'availability', label: 'Availability', handler: 'onNavigateToAvailability' },
  { key: 'staff', label: 'Staff', handler: 'onNavigateToStaff' },
  { key: 'analytics', label: 'Analytics', handler: 'onNavigateToAnalytics' },
];

const BusinessNav = ({ active, ...handlers }) => (
  <nav className="business-nav">
    {TABS.map((tab) => (
      <button
        key={tab.key}
        type="button"
        className={`business-nav-tab ${active === tab.key ? 'active' : ''}`}
        onClick={handlers[tab.handler]}
      >
        {tab.label}
      </button>
    ))}
  </nav>
);

export default BusinessNav;
