import React, { useEffect, useState } from 'react';
import './BusinessDetail.css';
import OfferingCard from './OfferingCard';

const API_BASE_URL = process.env.REACT_APP_API_BASE_URL || 'http://localhost:8000';

const BusinessDetail = ({ businessId, onBack, token }) => {
  const [business, setBusiness] = useState(null);
  const [offerings, setOfferings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchBusinessData = async () => {
      if (!businessId) {
        setError('No business selected');
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);

      try {
        const [businessRes, offeringsRes] = await Promise.all([
          fetch(`${API_BASE_URL}/business/${businessId}`),
          fetch(`${API_BASE_URL}/offerings/business/${businessId}`),
        ]);

        if (!businessRes.ok) {
          const body = await businessRes.json();
          throw new Error(body.detail || 'Unable to load business details');
        }

        if (!offeringsRes.ok) {
          const body = await offeringsRes.json();
          throw new Error(body.detail || 'Unable to load offerings');
        }

        const businessData = await businessRes.json();
        const offeringsData = await offeringsRes.json();

        setBusiness(businessData);
        setOfferings(offeringsData);
      } catch (err) {
        setError(err.message || 'Unable to load business details');
      } finally {
        setLoading(false);
      }
    };

    fetchBusinessData();
  }, [businessId]);

  if (loading) {
    return (
      <div className="business-detail-container">
        <div className="business-detail-card">
          <div className="loading-message">Loading business details...</div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="business-detail-container">
        <div className="business-detail-card">
          <div className="error-message">{error}</div>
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
            <h1 className="business-title">{business.business_name}</h1>
            <p className="business-details-info">{business.location}</p>
            <p className="business-details-info">{business.description}</p>
          </div>
        </div>

        <div className="offerings-section">
          <h2 className="offerings-title">Available Offerings</h2>
          <div className="offerings-grid">
            {offerings.length > 0 ? (
              offerings.map((offering) => (
                <OfferingCard key={offering.id} offering={offering} token={token} />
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
