import React, { useEffect, useState } from 'react';
import './BusinessStaff.css';
import BusinessSwitcher from '../BusinessSwitcher/BusinessSwitcher';
import BusinessNav from '../BusinessNav/BusinessNav';
import { useAppContext } from '../../context/AppContext';

const BusinessStaff = ({ onBack, onCreateNewBusiness, ...nav }) => {
  const {
    apiBaseUrl, token, myBusinesses, activeBusinessId, setActiveBusinessId, activeBusiness, isOwnerOfActive,
  } = useAppContext();

  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [username, setUsername] = useState('');
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!token || !activeBusinessId) {
      setStaff([]);
      setLoading(false);
      return;
    }

    const controller = new AbortController();

    const fetchStaff = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(`${apiBaseUrl}/business/${activeBusinessId}/staff`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (response.ok) {
          setStaff(await response.json());
        } else {
          setStaff([]);
        }
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError(err.message || 'Unable to load staff');
        }
      } finally {
        setLoading(false);
      }
    };

    fetchStaff();
    return () => controller.abort();
  }, [token, activeBusinessId, apiBaseUrl]);

  const handleAddStaff = async (e) => {
    e.preventDefault();
    setFormError(null);
    if (!username.trim()) {
      setFormError('Enter a username.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch(`${apiBaseUrl}/business/${activeBusinessId}/staff`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ username: username.trim() }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.detail || 'Failed to add staff member');
      }
      setStaff((prev) => [...prev, data]);
      setUsername('');
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemoveStaff = async (staffId) => {
    if (!window.confirm('Remove this person\'s access to the business?')) return;
    try {
      const response = await fetch(`${apiBaseUrl}/business/${activeBusinessId}/staff/${staffId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        const err = await response.json().catch(() => null);
        throw new Error(err?.detail || 'Failed to remove staff member');
      }
      setStaff((prev) => prev.filter((s) => s.id !== staffId));
    } catch (err) {
      alert(err.message);
    }
  };

  if (myBusinesses.length === 0) {
    return (
      <div className="business-staff-container">
        <div className="business-staff-card">
          <p>You don't have any businesses yet.</p>
          <button type="button" className="back-button" onClick={onBack}>← Back to Dashboard</button>
        </div>
      </div>
    );
  }

  return (
    <div className="business-staff-container">
      <div className="business-staff-card">
        <div className="staff-header">
          <div>
            <div className="staff-title">Staff</div>
            <div className="staff-subtitle">{activeBusiness?.business_name || 'Your Business'}</div>
            <BusinessSwitcher
              businesses={myBusinesses}
              activeBusinessId={activeBusinessId}
              onSwitch={setActiveBusinessId}
              onCreateNew={onCreateNewBusiness}
            />
          </div>
          <button type="button" className="back-button" onClick={onBack}>← Back to Dashboard</button>
        </div>

        <BusinessNav active="staff" {...nav} />

        <p className="staff-explainer">
          Staff can manage offerings, bookings, and availability for this business, same as you - except
          they can't delete the business or manage who else has access.
        </p>

        {isOwnerOfActive ? (
          <form className="add-staff-form" onSubmit={handleAddStaff}>
            {formError && <div className="form-error">{formError}</div>}
            <div className="add-staff-row">
              <input
                type="text"
                placeholder="Their username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
              <button type="submit" className="submit-button" disabled={submitting}>
                {submitting ? 'Adding…' : 'Add staff member'}
              </button>
            </div>
          </form>
        ) : (
          <div className="staff-readonly-notice">Only the business owner can add or remove staff.</div>
        )}

        {error && <div className="error-message">{error}</div>}

        {loading ? (
          <div className="no-staff">Loading…</div>
        ) : staff.length > 0 ? (
          <ul className="staff-list">
            {staff.map((member) => (
              <li key={member.id} className="staff-item">
                <span className="staff-username">{member.username}</span>
                {isOwnerOfActive && (
                  <button type="button" className="remove-staff-button" onClick={() => handleRemoveStaff(member.id)}>
                    Remove
                  </button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <div className="no-staff">No staff added yet - it's just you.</div>
        )}
      </div>
    </div>
  );
};

export default BusinessStaff;
