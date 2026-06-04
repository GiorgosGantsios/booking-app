import React, { useState } from 'react';
import './BusinessDetail.css';
import OfferingCard from './OfferingCard';

const businessesData = [
  {
    id: 1,
    name: 'Bluebird Studio',
    location: 'Downtown',
    offerings: [
      { id: 1, title: 'Haircut', price: 35, duration: 30 },
      { id: 2, title: 'Hair Color', price: 65, duration: 60 },
      { id: 3, title: 'Full Service', price: 95, duration: 90 },
    ],
  },
  {
    id: 2,
    name: 'Maple Wellness',
    location: 'Uptown',
    offerings: [
      { id: 4, title: 'Swedish Massage', price: 80, duration: 60 },
      { id: 5, title: 'Facial Treatment', price: 75, duration: 50 },
      { id: 6, title: 'Spa Package', price: 150, duration: 120 },
    ],
  },
  {
    id: 3,
    name: 'Peak Fitness',
    location: 'Riverside',
    offerings: [
      { id: 7, title: 'Personal Training', price: 60, duration: 60 },
      { id: 8, title: 'Group Class', price: 25, duration: 45 },
      { id: 9, title: 'Monthly Membership', price: 99, duration: 'unlimited' },
    ],
  },
  {
    id: 4,
    name: 'Petal Cafe',
    location: 'Midtown',
    offerings: [
      { id: 10, title: 'Meeting Room', price: 40, duration: 60 },
      { id: 11, title: 'Event Space', price: 150, duration: 180 },
      { id: 12, title: 'Co-working Day Pass', price: 20, duration: 'day' },
    ],
  },
  {
    id: 5,
    name: 'Canvas Creative',
    location: 'Old Town',
    offerings: [
      { id: 13, title: 'Painting Workshop', price: 50, duration: 120 },
      { id: 14, title: 'Pottery Class', price: 45, duration: 90 },
      { id: 15, title: 'Private Lesson', price: 70, duration: 60 },
    ],
  },
  {
    id: 6,
    name: 'Glow Dental',
    location: 'City Center',
    offerings: [
      { id: 16, title: 'Cleaning', price: 120, duration: 45 },
      { id: 17, title: 'Whitening', price: 200, duration: 60 },
      { id: 18, title: 'Check-up', price: 80, duration: 30 },
    ],
  },
];

const BusinessDetail = ({ businessId, onBack }) => {
  const business = businessesData.find((b) => b.id === businessId);

  if (!business) {
    return (
      <div className="business-detail-container">
        <div className="business-detail-card">
          <div className="error-message">Business not found</div>
          <button type="button" className="back-button" onClick={onBack}>
            ← Back to businesses
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="business-detail-container">
      <div className="business-detail-card">
        <button type="button" className="back-button" onClick={onBack}>
          ← Back to businesses
        </button>

        <div className="business-header">
          <div>
            <h1 className="business-title">{business.name}</h1>
            <p className="business-details-info">{business.location}</p>
          </div>
        </div>

        <div className="offerings-section">
          <h2 className="offerings-title">Available Offerings</h2>
          <div className="offerings-grid">
            {business.offerings.length > 0 ? (
              business.offerings.map((offering) => (
                <OfferingCard key={offering.id} offering={offering} />
              ))
            ) : (
              <p className="no-offerings">No offerings available for this business.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default BusinessDetail;
