import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import CustomerShell from '../CustomerShell/CustomerShell';
import WeekStrip from '../CustomerShell/WeekStrip';
import { WEEKDAYS, formatDuration, formatPrice, weekdayName } from '../CustomerShell/format';
import BookingPanel from './BookingPanel';
import './BusinessDetailPage.css';
// Legacy rules: the business-owner screens still match these global class
// names (.back-button, .calendar-day, .offering-card …), so the files stay
// imported even though this screen no longer uses them.
import './BusinessDetail.css';
import './OfferingCard.css';

import { API_BASE_URL } from '../../config';

// The screen's question: when can I book this, and for how much?
const BusinessDetail = ({ businessId, token }) => {
  const [business, setBusiness] = useState(null);
  const [offerings, setOfferings] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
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
        setSelectedId(offeringsData.length ? offeringsData[0].id : null);
      } catch (err) {
        setError(err.message || 'Unable to load business details');
      } finally {
        setLoading(false);
      }
    };

    fetchBusinessData();
  }, [businessId]);

  const selected = offerings.find((offering) => offering.id === selectedId);

  return (
    <CustomerShell>
      <nav className="bk-crumbs" aria-label="Breadcrumb">
        <Link to="/">Businesses</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{business ? business.business_name : '…'}</span>
      </nav>

      {loading ? (
        <div className="bk-detail-head" aria-busy="true">
          <span className="bk-monogram bk-monogram-lg" />
          <div>
            <span className="bk-skeleton" style={{ width: 220, height: 28 }} />
            <span className="bk-skeleton" style={{ width: 160, marginTop: 12 }} />
          </div>
        </div>
      ) : error ? (
        <>
          <h1 className="bk-title">Business not available</h1>
          <div className="bk-notice bk-notice-negative bk-detail-error">
            Couldn't load this business: {error}. <Link to="/">Back to all businesses</Link>
          </div>
        </>
      ) : (
        <>
          <header className="bk-detail-head">
            <span className="bk-monogram bk-monogram-lg" aria-hidden="true">
              {(business.business_name || '?').trim().charAt(0)}
            </span>
            <div className="bk-detail-id">
              <h1 className="bk-title">{business.business_name}</h1>
              <p className="bk-detail-meta">
                {[business.location, business.description !== business.business_name && business.description]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>
            {business.business_email && (
              <a
                className="bk-button bk-button-outline bk-detail-contact"
                href={`mailto:${business.business_email}`}
                title={business.business_email}
              >
                Email the business
              </a>
            )}
          </header>

          {offerings.length === 0 ? (
            <div className="bk-empty bk-detail-empty">
              {business.business_name} hasn't listed any services yet, so there is nothing to book.{' '}
              <Link className="bk-link" to="/">
                Browse other businesses
              </Link>
            </div>
          ) : (
            <div className="bk-detail-grid">
              <section className="bk-services" aria-labelledby="bk-services-title">
                <div className="bk-block-head">
                  <h2 id="bk-services-title" className="bk-section-title">
                    Services
                  </h2>
                  <span className="bk-count num">{offerings.length}</span>
                </div>
                <ul className="bk-service-list">
                  {offerings.map((offering) => (
                    <li key={offering.id}>
                      <button
                        type="button"
                        className={`bk-service${offering.id === selectedId ? ' is-selected' : ''}`}
                        aria-pressed={offering.id === selectedId}
                        onClick={() => setSelectedId(offering.id)}
                      >
                        <span className="bk-service-line">
                          <span className="bk-service-name">{offering.name || offering.title}</span>
                          <span className="bk-service-price num">{formatPrice(offering.price)}</span>
                        </span>
                        <span className="bk-service-line">
                          <span className="bk-service-meta">{formatDuration(offering.duration)}</span>
                          <WeekStrip days={(offering.available_days || []).map((d) => d.toLowerCase())} />
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>

              {selected && <BookingPanel key={selected.id} offering={selected} token={token} />}

              {selected && (
                <dl className="bk-service-facts">
                  <dt>Booking days</dt>
                  <dd>
                    {(selected.available_days || []).length
                      ? WEEKDAYS.filter((day) =>
                          selected.available_days.map((d) => d.toLowerCase()).includes(day)
                        )
                          .map(weekdayName)
                          .join(', ')
                      : '—'}
                  </dd>
                  <dt>Times between</dt>
                  <dd className="num">
                    {selected.start_time && selected.end_time
                      ? `${selected.start_time.slice(0, 5)} and ${selected.end_time.slice(0, 5)}`
                      : '—'}
                  </dd>
                  <dt>Each booking</dt>
                  <dd className="num">{formatDuration(selected.duration)}</dd>
                  <dt>Price</dt>
                  <dd className="num">{formatPrice(selected.price)}</dd>
                </dl>
              )}
            </div>
          )}
        </>
      )}
    </CustomerShell>
  );
};

export default BusinessDetail;
