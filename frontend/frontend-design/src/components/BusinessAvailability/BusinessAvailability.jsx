import React, { useEffect, useState } from 'react';
import './BusinessAvailability.css';
import BusinessSwitcher from '../BusinessSwitcher/BusinessSwitcher';
import BusinessNav from '../BusinessNav/BusinessNav';
import { useAppContext } from '../../context/AppContext';

const todayIso = () => new Date().toISOString().slice(0, 10);

const BusinessAvailability = ({ onBack, onCreateNewBusiness, ...nav }) => {
  const {
    apiBaseUrl, token, myBusinesses, activeBusinessId, setActiveBusinessId, activeBusiness,
  } = useAppContext();

  const [exceptions, setExceptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [formDate, setFormDate] = useState(todayIso());
  const [formReason, setFormReason] = useState('');
  const [formError, setFormError] = useState(null);
  const [conflictWarning, setConflictWarning] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!token || !activeBusinessId) {
      setExceptions([]);
      setLoading(false);
      return;
    }

    const controller = new AbortController();

    const fetchExceptions = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(`${apiBaseUrl}/business/${activeBusinessId}/exceptions`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (response.ok) {
          setExceptions(await response.json());
        } else {
          setExceptions([]);
        }
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError(err.message || 'Unable to load availability exceptions');
        }
      } finally {
        setLoading(false);
      }
    };

    fetchExceptions();
    return () => controller.abort();
  }, [token, activeBusinessId, apiBaseUrl]);

  const handleAddException = async (e) => {
    e.preventDefault();
    setFormError(null);
    setConflictWarning(null);

    if (!formDate) {
      setFormError('Pick a date.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch(`${apiBaseUrl}/business/${activeBusinessId}/exceptions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ date: formDate, reason: formReason || null }),
      });
      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(data?.detail || 'Failed to block off this date');
      }

      setExceptions((prev) => [...prev, data.exception].sort((a, b) => a.date.localeCompare(b.date)));
      if (data.conflicting_bookings?.length > 0) {
        setConflictWarning(data.conflicting_bookings);
      }
      setFormReason('');
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemoveException = async (exceptionId) => {
    if (!window.confirm('Re-open this date for bookings?')) return;
    try {
      const response = await fetch(`${apiBaseUrl}/business/${activeBusinessId}/exceptions/${exceptionId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        const err = await response.json().catch(() => null);
        throw new Error(err?.detail || 'Failed to remove exception');
      }
      setExceptions((prev) => prev.filter((exc) => exc.id !== exceptionId));
    } catch (err) {
      alert(err.message);
    }
  };

  if (myBusinesses.length === 0) {
    return (
      <div className="business-availability-container">
        <div className="business-availability-card">
          <p>You don't have any businesses yet.</p>
          <button type="button" className="back-button" onClick={onBack}>← Back to Dashboard</button>
        </div>
      </div>
    );
  }

  return (
    <div className="business-availability-container">
      <div className="business-availability-card">
        <div className="availability-header">
          <div>
            <div className="availability-title">Availability</div>
            <div className="availability-subtitle">{activeBusiness?.business_name || 'Your Business'}</div>
            <BusinessSwitcher
              businesses={myBusinesses}
              activeBusinessId={activeBusinessId}
              onSwitch={setActiveBusinessId}
              onCreateNew={onCreateNewBusiness}
            />
          </div>
          <button type="button" className="back-button" onClick={onBack}>← Back to Dashboard</button>
        </div>

        <BusinessNav active="availability" {...nav} />

        <p className="availability-explainer">
          Block off a date (holiday, day off) across every offering for this business. Slots that are
          already booked on that date are never deleted automatically - they'll show up below so you can
          cancel or reschedule them yourself.
        </p>

        <form className="add-exception-form" onSubmit={handleAddException}>
          {formError && <div className="form-error">{formError}</div>}
          <div className="add-exception-row">
            <input type="date" value={formDate} onChange={(e) => setFormDate(e.target.value)} required />
            <input
              type="text"
              placeholder="Reason (optional) - e.g. Christmas Day"
              value={formReason}
              onChange={(e) => setFormReason(e.target.value)}
            />
            <button type="submit" className="submit-button" disabled={submitting}>
              {submitting ? 'Blocking…' : 'Block this date'}
            </button>
          </div>
        </form>

        {conflictWarning && (
          <div className="conflict-warning">
            <strong>Heads up:</strong> {conflictWarning.length} existing booking{conflictWarning.length !== 1 ? 's' : ''} fall{conflictWarning.length === 1 ? 's' : ''} on this date and weren't touched. Handle them from the Dashboard:
            <ul>
              {conflictWarning.map((c) => (
                <li key={c.booking_id}>
                  {c.offering_name || 'Booking'} - customer #{c.customer_id} at{' '}
                  {new Date(c.start_time).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' })}
                </li>
              ))}
            </ul>
          </div>
        )}

        {error && <div className="error-message">{error}</div>}

        {loading ? (
          <div className="no-exceptions">Loading…</div>
        ) : exceptions.length > 0 ? (
          <ul className="exceptions-list">
            {exceptions.map((exc) => (
              <li key={exc.id} className="exception-item">
                <div>
                  <span className="exception-date">
                    {new Date(`${exc.date}T00:00:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
                  </span>
                  {exc.reason && <span className="exception-reason"> — {exc.reason}</span>}
                </div>
                <button type="button" className="remove-exception-button" onClick={() => handleRemoveException(exc.id)}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="no-exceptions">No blocked dates yet.</div>
        )}
      </div>
    </div>
  );
};

export default BusinessAvailability;
