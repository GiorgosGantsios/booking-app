import React, { useEffect, useMemo, useRef, useState } from 'react';
import './BusinessHome.css';
import BusinessSwitcher from '../BusinessSwitcher/BusinessSwitcher';
import BusinessNav from '../BusinessNav/BusinessNav';
import CreateBusinessForm from '../CreateBusinessForm/CreateBusinessForm';
import { useAppContext } from '../../context/AppContext';

const defaultDate = new Date().toISOString().slice(0, 10);
const todayIso = () => new Date().toISOString().slice(0, 10);

const getDaysInMonth = (year, month) => new Date(year, month + 1, 0).getDate();

const defaultMonth = () => {
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() };
};

const normalizeBooking = (booking) => {
  const slot = booking.slot || null;
  const startTime = slot?.start_time ? new Date(slot.start_time) : null;
  const pendingSlot = booking.pending_slot || null;
  const pendingStartTime = pendingSlot?.start_time ? new Date(pendingSlot.start_time) : null;

  return {
    ...booking,
    slot,
    pendingSlot,
    date: startTime ? startTime.toISOString().slice(0, 10) : '',
    time: startTime
      ? startTime.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
      : 'TBD',
    pendingTimeLabel: pendingStartTime
      ? pendingStartTime.toLocaleString('en-US', {
          weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
        })
      : null,
    status: 'Confirmed',
  };
};

const BusinessHome = ({ onBack, onCreateNewBusiness, ...nav }) => {
  const {
    apiBaseUrl, token, myBusinesses, myBusinessesLoaded,
    activeBusinessId, setActiveBusinessId, activeBusiness, handleBusinessCreated,
  } = useAppContext();

  const [bookings, setBookings] = useState([]);
  const [selectedDate, setSelectedDate] = useState(defaultDate);
  const [currentMonth, setCurrentMonth] = useState(defaultMonth);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Cancel / reschedule state
  const [reschedulingBookingId, setReschedulingBookingId] = useState(null);
  const [rescheduleSlots, setRescheduleSlots] = useState([]);
  const [rescheduleSelection, setRescheduleSelection] = useState('');
  const [actionError, setActionError] = useState(null);
  const [actionBusyId, setActionBusyId] = useState(null);

  // Guards the one-time "jump to your bookings" auto-navigation below so it
  // can't re-fire and override manual day clicks or Prev/Next month clicks
  // (same bug shape as the customer calendar - see AccountPage.jsx).
  const hasAutoSelectedBookingDateRef = useRef(false);

  // Reset the calendar selection and any open reschedule picker whenever the owner switches business.
  useEffect(() => {
    setSelectedDate(defaultDate);
    setCurrentMonth(defaultMonth());
    setReschedulingBookingId(null);
    hasAutoSelectedBookingDateRef.current = false;
  }, [activeBusinessId]);

  useEffect(() => {
    if (!token || !activeBusiness) {
      setLoading(false);
      return;
    }

    const controller = new AbortController();

    const fetchBusinessData = async () => {
      setLoading(true);
      setError(null);

      try {
        const offeringsResponse = await fetch(`${apiBaseUrl}/offerings/business/${activeBusiness.id}`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });

        if (offeringsResponse.ok) {
          const offerings = await offeringsResponse.json();

          const allBookingsPromises = offerings.map((offering) =>
            fetch(`${apiBaseUrl}/bookings/offering/${offering.id}`, {
              headers: { Authorization: `Bearer ${token}` },
              signal: controller.signal,
            }).then((res) => (res.ok ? res.json() : []))
          );

          const allBookingsArrays = await Promise.all(allBookingsPromises);
          setBookings(allBookingsArrays.flat().map(normalizeBooking));
        } else {
          setBookings([]);
        }
      } catch (fetchError) {
        if (fetchError.name !== 'AbortError') {
          setError(fetchError.message || 'Unable to load business data');
        }
      } finally {
        setLoading(false);
      }
    };

    fetchBusinessData();

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, activeBusiness?.id]);

  useEffect(() => {
    if (hasAutoSelectedBookingDateRef.current) return;
    if (bookings.length === 0) return;

    hasAutoSelectedBookingDateRef.current = true;

    if (!bookings.some((booking) => booking.date === selectedDate)) {
      const nextDate = bookings[0].date || defaultDate;
      setSelectedDate(nextDate);
      const parsed = new Date(nextDate);
      setCurrentMonth({ year: parsed.getFullYear(), month: parsed.getMonth() });
    }
  }, [bookings, selectedDate]);

  const monthDays = useMemo(
    () => Array.from({ length: getDaysInMonth(currentMonth.year, currentMonth.month) }, (_, index) => index + 1),
    [currentMonth]
  );

  const handlePrevMonth = () => {
    setCurrentMonth((prev) => (prev.month === 0 ? { year: prev.year - 1, month: 11 } : { ...prev, month: prev.month - 1 }));
  };

  const handleNextMonth = () => {
    setCurrentMonth((prev) => (prev.month === 11 ? { year: prev.year + 1, month: 0 } : { ...prev, month: prev.month + 1 }));
  };

  const selectedDateBookings = useMemo(
    () => bookings.filter((booking) => booking.date === selectedDate),
    [bookings, selectedDate]
  );

  const bookingsByOffering = useMemo(() => {
    const grouped = {};
    selectedDateBookings.forEach(booking => {
      const offeringName = booking.offering_name || 'Unknown Service';
      if (!grouped[offeringName]) {
        grouped[offeringName] = [];
      }
      grouped[offeringName].push(booking);
    });
    return grouped;
  }, [selectedDateBookings]);

  const bookingDates = useMemo(
    () => new Set(bookings.map((booking) => booking.date)),
    [bookings]
  );

  const monthLabel = new Date(currentMonth.year, currentMonth.month).toLocaleString('default', { month: 'long', year: 'numeric' });
  const today = todayIso();

  const handleCancelBooking = async (booking) => {
    if (!window.confirm('Cancel this booking? The slot will re-open for other customers.')) return;
    setActionError(null);
    setActionBusyId(booking.id);
    try {
      const response = await fetch(`${apiBaseUrl}/bookings/${booking.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        const err = await response.json().catch(() => null);
        throw new Error(err?.detail || 'Failed to cancel booking');
      }
      setBookings((prev) => prev.filter((b) => b.id !== booking.id));
      if (reschedulingBookingId === booking.id) setReschedulingBookingId(null);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setActionBusyId(null);
    }
  };

  const handleOpenReschedule = async (booking) => {
    setActionError(null);
    setReschedulingBookingId(booking.id);
    setRescheduleSelection('');
    setRescheduleSlots([]);

    const offeringId = booking.slot?.offering_id;
    if (!offeringId) return;

    try {
      const response = await fetch(`${apiBaseUrl}/slots/offering/${offeringId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.ok) {
        const slots = await response.json();
        const now = new Date();
        const available = slots
          .filter((s) => s.is_available && new Date(s.start_time) > now)
          .sort((a, b) => new Date(a.start_time) - new Date(b.start_time));
        setRescheduleSlots(available);
      }
    } catch (err) {
      setActionError('Unable to load open slots for rescheduling.');
    }
  };

  const handleConfirmReschedule = async (booking) => {
    if (!rescheduleSelection) return;
    setActionError(null);
    setActionBusyId(booking.id);
    try {
      const response = await fetch(`${apiBaseUrl}/bookings/${booking.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ slot_id: Number(rescheduleSelection) }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.detail || 'Failed to reschedule booking');
      }
      setBookings((prev) => prev.map((b) => (b.id === booking.id ? normalizeBooking(data) : b)));
      setReschedulingBookingId(null);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setActionBusyId(null);
    }
  };

  const handleWithdrawReschedule = async (booking) => {
    setActionError(null);
    setActionBusyId(booking.id);
    try {
      const response = await fetch(`${apiBaseUrl}/bookings/${booking.id}/decline-reschedule`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.detail || 'Failed to withdraw the reschedule request');
      }
      setBookings((prev) => prev.map((b) => (b.id === booking.id ? normalizeBooking(data) : b)));
    } catch (err) {
      setActionError(err.message);
    } finally {
      setActionBusyId(null);
    }
  };

  if (!myBusinessesLoaded) {
    return (
      <div className="business-home-container">
        <div className="business-home-card">Loading your businesses…</div>
      </div>
    );
  }

  if (myBusinesses.length === 0) {
    return (
      <div className="create-business-onboarding">
        <div>
          <CreateBusinessForm
            token={token}
            heading="Create your first business"
            subheading="Set this up once, then start adding offerings customers can book."
            submitLabel="Create business"
            onCreated={handleBusinessCreated}
          />
          <div style={{ textAlign: 'center', marginTop: 16 }}>
            <button type="button" className="back-button" onClick={onBack}>
              ← Back to search
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="business-home-container">
        <div className="business-home-card">Loading business data…</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="business-home-container">
        <div className="business-home-card">
          <div className="error-message">{error}</div>
          <button type="button" className="back-button" onClick={onBack}>
            ← Back to search
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="business-home-container">
      <div className="business-home-card">
        <div className="business-header">
          <div>
            <div className="business-title">Business Dashboard</div>
            <div className="business-subtitle">
              {activeBusiness ? `${activeBusiness.business_name} · ${activeBusiness.location}` : 'Your Business'}
            </div>
            <BusinessSwitcher
              businesses={myBusinesses}
              activeBusinessId={activeBusinessId}
              onSwitch={setActiveBusinessId}
              onCreateNew={onCreateNewBusiness}
            />
          </div>
          <div className="business-header-actions">
            <button type="button" className="back-button" onClick={onBack}>
              ← Back to search
            </button>
          </div>
        </div>

        <BusinessNav active="dashboard" {...nav} />

        {actionError && <div className="form-error">{actionError}</div>}

        <div className="business-content">
          <section className="calendar-panel">
            <div className="calendar-header">
              <div>
                <div className="calendar-title">{monthLabel}</div>
                <div className="calendar-subtitle">Select a day to view bookings</div>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <button type="button" className="month-nav-button" onClick={handlePrevMonth}>
                  ← Prev
                </button>
                <button type="button" className="month-nav-button" onClick={handleNextMonth}>
                  Next →
                </button>
              </div>
            </div>

            <div className="calendar-grid">
              {monthDays.map((day) => {
                const dateString = `${currentMonth.year}-${String(currentMonth.month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                const hasBooking = bookingDates.has(dateString);
                const isPast = dateString < today;
                return (
                  <button
                    key={day}
                    type="button"
                    className={`calendar-day ${selectedDate === dateString ? 'selected' : ''} ${hasBooking ? 'has-booking' : ''} ${isPast ? 'past' : ''}`}
                    onClick={() => setSelectedDate(dateString)}
                  >
                    <span>{day}</span>
                    {hasBooking && <span className="booking-dot" />}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="bookings-panel">
            <div className="day-bookings-header">
              Bookings for {new Date(selectedDate).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
              {selectedDate < today && <span className="past-day-badge">Past</span>}
            </div>

            {Object.keys(bookingsByOffering).length > 0 ? (
              <div className="offerings-bookings-list">
                {Object.entries(bookingsByOffering).map(([offeringName, offeringBookings]) => (
                  <div key={offeringName} className="offering-bookings-card">
                    <div className="offering-bookings-header">
                      <h3>{offeringName}</h3>
                      <span className="booking-count">{offeringBookings.length} booking{offeringBookings.length !== 1 ? 's' : ''}</span>
                    </div>
                    <ul className="booking-list">
                      {offeringBookings.map((booking) => (
                        <li key={booking.id} className={`booking-list-item ${booking.date < today ? 'past' : ''}`}>
                          <div className="booking-row">
                            <div className="booking-customer-info">
                              <span className="customer-name">Customer ID: {booking.customer_id}</span>
                              {booking.notes && <span className="booking-notes">"{booking.notes}"</span>}
                            </div>
                            <div className="booking-meta">
                              <span className="booking-time">{booking.time}</span>
                              <span className="booking-status confirmed">{booking.status}</span>
                            </div>
                            <div className="booking-actions">
                              {!booking.pendingSlot && (
                                <button
                                  type="button"
                                  className="reschedule-button"
                                  disabled={actionBusyId === booking.id}
                                  onClick={() => (reschedulingBookingId === booking.id
                                    ? setReschedulingBookingId(null)
                                    : handleOpenReschedule(booking))}
                                >
                                  Reschedule
                                </button>
                              )}
                              <button
                                type="button"
                                className="cancel-booking-button"
                                disabled={actionBusyId === booking.id}
                                onClick={() => handleCancelBooking(booking)}
                              >
                                Cancel
                              </button>
                            </div>
                          </div>

                          {booking.pendingSlot && (
                            <div className="pending-reschedule-note">
                              <span>
                                Reschedule proposed for <strong>{booking.pendingTimeLabel}</strong> - awaiting customer confirmation.
                              </span>
                              <button
                                type="button"
                                className="withdraw-reschedule-button"
                                disabled={actionBusyId === booking.id}
                                onClick={() => handleWithdrawReschedule(booking)}
                              >
                                Withdraw
                              </button>
                            </div>
                          )}

                          {reschedulingBookingId === booking.id && (
                            <div className="reschedule-picker">
                              {rescheduleSlots.length > 0 ? (
                                <>
                                  <select
                                    value={rescheduleSelection}
                                    onChange={(e) => setRescheduleSelection(e.target.value)}
                                  >
                                    <option value="">Choose a new time…</option>
                                    {rescheduleSlots.map((slot) => (
                                      <option key={slot.id} value={slot.id}>
                                        {new Date(slot.start_time).toLocaleString('en-US', {
                                          weekday: 'short', month: 'short', day: 'numeric',
                                          hour: 'numeric', minute: '2-digit',
                                        })}
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    className="confirm-reschedule-button"
                                    disabled={!rescheduleSelection || actionBusyId === booking.id}
                                    onClick={() => handleConfirmReschedule(booking)}
                                  >
                                    Confirm
                                  </button>
                                </>
                              ) : (
                                <span className="no-slots-message">No other open slots for this service yet.</span>
                              )}
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            ) : (
              <div className="booking-empty">No bookings for this day.</div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

export default BusinessHome;
