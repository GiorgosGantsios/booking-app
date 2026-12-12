import React, { useEffect, useMemo, useRef, useState } from 'react';
import './AccountPage.css';

import { API_BASE_URL } from '../../config';

const getDaysInMonth = (year, month) => new Date(year, month + 1, 0).getDate();
const todayIso = () => new Date().toISOString().slice(0, 10);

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

const AccountPage = ({ token, onBack }) => {
  const [user, setUser] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10));
  const [showAll, setShowAll] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [actionBusyId, setActionBusyId] = useState(null);

  // Calendar navigation state - defaults to current month
  const [currentMonth, setCurrentMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  // Guards the one-time "jump to your bookings" auto-navigation below so it
  // can't re-fire and override manual Prev/Next month clicks.
  const hasAutoNavigatedToBookingsRef = useRef(false);

  useEffect(() => {
    if (!token) return;

    const controller = new AbortController();

    const fetchAccountData = async () => {
      setLoading(true);
      setError(null);

      try {
        const userResponse = await fetch(`${API_BASE_URL}/users/me`, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
          },
          signal: controller.signal,
        });

        if (!userResponse.ok) {
          const errorPayload = await userResponse.json().catch(() => null);
          throw new Error(errorPayload?.detail || 'Unable to load account information');
        }

        const userData = await userResponse.json();
        setUser(userData);

        const bookingsResponse = await fetch(`${API_BASE_URL}/bookings/customer/${userData.id}`, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
          },
          signal: controller.signal,
        });

        if (!bookingsResponse.ok) {
          const errorPayload = await bookingsResponse.json().catch(() => null);
          throw new Error(errorPayload?.detail || 'Unable to load bookings');
        }

        const fetchedBookings = await bookingsResponse.json();
        setBookings(fetchedBookings.map(normalizeBooking));
      } catch (fetchError) {
        if (fetchError.name !== 'AbortError') {
          setError(fetchError.message || 'Unable to load account page');
        }
      } finally {
        setLoading(false);
      }
    };

    fetchAccountData();

    return () => controller.abort();
  }, [token]);

  useEffect(() => {
    // Jump the calendar to show your bookings on first load only. This used
    // to also depend on `currentMonth`, which made it re-fire on every Prev
    // /Next click and immediately snap back to the bookings' month - that
    // was the "calendar is stuck" bug. It should run at most once per visit.
    if (hasAutoNavigatedToBookingsRef.current) return;
    if (bookings.length === 0) return;

    hasAutoNavigatedToBookingsRef.current = true;

    if (!bookings.some((booking) => booking.date === selectedDate)) {
      const firstBookingDate = new Date(bookings[0].date || new Date());
      setCurrentMonth({ year: firstBookingDate.getFullYear(), month: firstBookingDate.getMonth() });
    }
  }, [bookings, selectedDate]);

  const monthDays = useMemo(
    () => Array.from({ length: getDaysInMonth(currentMonth.year, currentMonth.month) }, (_, index) => index + 1),
    [currentMonth]
  );

  const todayBookings = useMemo(
    () => bookings.filter((booking) => booking.date === selectedDate),
    [bookings, selectedDate]
  );

  const bookingDates = useMemo(
    () => new Set(bookings.map((booking) => booking.date)),
    [bookings]
  );

  const upcomingCount = useMemo(
    () => bookings.filter((booking) => booking.date >= new Date().toISOString().slice(0, 10)).length,
    [bookings]
  );

  const monthLabel = useMemo(() => {
    const date = new Date(currentMonth.year, currentMonth.month);
    return date.toLocaleString('default', { month: 'long', year: 'numeric' });
  }, [currentMonth]);

  const handlePrevMonth = () => {
    setCurrentMonth(prev => {
      if (prev.month === 0) {
        return { year: prev.year - 1, month: 11 };
      }
      return { ...prev, month: prev.month - 1 };
    });
  };

  const handleNextMonth = () => {
    setCurrentMonth(prev => {
      if (prev.month === 11) {
        return { year: prev.year + 1, month: 0 };
      }
      return { ...prev, month: prev.month + 1 };
    });
  };

  const handleDayClick = (day) => {
    const dateString = `${currentMonth.year}-${String(currentMonth.month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    setSelectedDate(dateString);
    setShowAll(false);
  };

  const pendingReschedules = useMemo(
    () => bookings.filter((booking) => booking.pendingSlot),
    [bookings]
  );

  const handleConfirmReschedule = async (booking) => {
    setActionError(null);
    setActionBusyId(booking.id);
    try {
      const response = await fetch(`${API_BASE_URL}/bookings/${booking.id}/confirm-reschedule`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.detail || 'Failed to confirm the reschedule');
      }
      setBookings((prev) => prev.map((b) => (b.id === booking.id ? normalizeBooking(data) : b)));
    } catch (err) {
      setActionError(err.message);
    } finally {
      setActionBusyId(null);
    }
  };

  const handleDeclineReschedule = async (booking) => {
    setActionError(null);
    setActionBusyId(booking.id);
    try {
      const response = await fetch(`${API_BASE_URL}/bookings/${booking.id}/decline-reschedule`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.detail || 'Failed to decline the reschedule');
      }
      setBookings((prev) => prev.map((b) => (b.id === booking.id ? normalizeBooking(data) : b)));
    } catch (err) {
      setActionError(err.message);
    } finally {
      setActionBusyId(null);
    }
  };

  return (
    <div className="account-page-container">
      <div className="account-page-card">
        <div className="account-header">
          <div>
            <div className="account-title">My Account</div>
            <div className="account-subtitle">Your bookings, calendar, and account activity in one place.</div>
          </div>
          <button type="button" className="back-button" onClick={onBack}>
            ← Back to search
          </button>
        </div>

        <div className="account-overview">
          <div className="account-details-card">
            <div className="account-details-title">Account details</div>
            <p className="account-detail-line"><strong>Name:</strong> {user?.username || 'Customer'}</p>
            <p className="account-detail-line"><strong>Email:</strong> {user?.email || 'Not available'}</p>
            <p className="account-detail-line"><strong>Role:</strong> {user?.is_customer ? 'Customer' : 'Business user'}</p>
          </div>
          <div className="upcoming-bookings-card">
            <div className="upcoming-title">Upcoming bookings</div>
            <div className="upcoming-value">{upcomingCount}</div>
            <div className="upcoming-note">Click any date to see bookings scheduled for that day.</div>
          </div>
        </div>

        {loading ? (
          <div className="day-bookings-card">Loading account details…</div>
        ) : error ? (
          <div className="day-bookings-card">{error}</div>
        ) : (
          <div className="account-content">
            {actionError && <div className="form-error">{actionError}</div>}

            {pendingReschedules.length > 0 && (
              <section className="pending-reschedules-panel">
                <div className="pending-reschedules-header">
                  Reschedule request{pendingReschedules.length !== 1 ? 's' : ''} awaiting your confirmation
                </div>
                {pendingReschedules.map((booking) => (
                  <div key={booking.id} className="pending-reschedule-card">
                    <div className="pending-reschedule-details">
                      <div className="booking-business">{booking.business_name || 'Business'}</div>
                      <div className="booking-service">{booking.offering_name || 'Booking'}</div>
                      <div className="pending-reschedule-times">
                        <span className="pending-old-time">From {booking.time} on {new Date(booking.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
                        <span className="pending-arrow">→</span>
                        <span className="pending-new-time">{booking.pendingTimeLabel}</span>
                      </div>
                    </div>
                    <div className="pending-reschedule-actions">
                      <button
                        type="button"
                        className="confirm-reschedule-button"
                        disabled={actionBusyId === booking.id}
                        onClick={() => handleConfirmReschedule(booking)}
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        className="decline-reschedule-button"
                        disabled={actionBusyId === booking.id}
                        onClick={() => handleDeclineReschedule(booking)}
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                ))}
              </section>
            )}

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
                  <button type="button" className="all-bookings-toggle" onClick={() => setShowAll((current) => !current)}>
                    {showAll ? 'Hide all bookings' : 'View all bookings'}
                  </button>
                </div>
              </div>

              <div className="calendar-grid">
                {monthDays.map((day) => {
                  const dateString = `${currentMonth.year}-${String(currentMonth.month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                  const hasBooking = bookingDates.has(dateString);
                  const isPast = dateString < todayIso();
                  return (
                    <button
                      key={day}
                      type="button"
                      className={`calendar-day ${selectedDate === dateString ? 'selected' : ''} ${hasBooking ? 'has-booking' : ''} ${isPast ? 'past' : ''}`}
                      onClick={() => handleDayClick(day)}
                    >
                      <span>{day}</span>
                      {hasBooking && <span className="booking-dot" />}
                    </button>
                  );
                })}
              </div>

              <div className="day-bookings-card">
                <div className="day-bookings-header">
                  Bookings on {new Date(selectedDate).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
                  {selectedDate < todayIso() && <span className="past-day-badge">Past</span>}
                </div>
                {todayBookings.length > 0 ? (
                  <ul className="booking-list">
                    {todayBookings.map((booking) => (
                      <li key={booking.id} className={`booking-list-item ${booking.date < todayIso() ? 'past' : ''}`}>
                        <div>
                          <div className="booking-business">{booking.business_name || 'Business'}</div>
                          <div className="booking-service">{booking.offering_name || (booking.slot ? `Slot ${booking.slot.id}` : 'Booked slot')}</div>
                          {(booking.duration || booking.price) && (
                            <div className="booking-service">
                              {booking.duration ? `${booking.duration} min` : ''}
                              {booking.duration && booking.price ? ' · ' : ''}
                              {booking.price ? `$${booking.price}` : ''}
                            </div>
                          )}
                        </div>
                        <div className="booking-meta">
                          <span>{booking.time}</span>
                          <span className="booking-status confirmed">Confirmed</span>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="booking-empty">No bookings for this day.</div>
                )}
              </div>
            </section>

            {showAll && (
              <section className="all-bookings-panel">
                <div className="all-bookings-header">All bookings</div>
                <div className="all-bookings-list">
                  {bookings.length > 0 ? (
                    bookings.map((booking) => (
                      <article key={booking.id} className={`all-booking-card ${booking.date < todayIso() ? 'past' : ''}`}>
                        <div className="all-booking-left">
                          <div className="booking-business">{booking.business_name || 'Business'}</div>
                          <div className="booking-service">{booking.offering_name || (booking.slot ? `Slot ${booking.slot.id}` : 'Booked slot')}</div>
                          {(booking.duration || booking.price) && (
                            <div className="booking-service">
                              {booking.duration ? `${booking.duration} min` : ''}
                              {booking.duration && booking.price ? ' · ' : ''}
                              {booking.price ? `$${booking.price}` : ''}
                            </div>
                          )}
                        </div>
                        <div className="all-booking-right">
                          <span className="booking-date">{new Date(booking.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
                          <span className="booking-status confirmed">Confirmed</span>
                        </div>
                      </article>
                    ))
                  ) : (
                    <div className="booking-empty">You don't have any bookings yet.</div>
                  )}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default AccountPage;