import React from 'react';
import './BusinessSwitcher.css';

const BusinessSwitcher = ({ businesses, activeBusinessId, onSwitch, onCreateNew }) => {
  return (
    <div className="business-switcher">
      <label htmlFor="business-switcher-select">Business:</label>
      <select
        id="business-switcher-select"
        className="business-switcher-select"
        value={activeBusinessId ?? ''}
        onChange={(event) => onSwitch(Number(event.target.value))}
      >
        {businesses.map((business) => (
          <option key={business.id} value={business.id}>
            {business.business_name}
          </option>
        ))}
      </select>
      <button type="button" className="business-switcher-new-button" onClick={onCreateNew}>
        + New business
      </button>
    </div>
  );
};

export default BusinessSwitcher;
