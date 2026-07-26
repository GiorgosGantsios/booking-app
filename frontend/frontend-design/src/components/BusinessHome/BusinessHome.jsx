import React, { useEffect, useMemo, useState } from 'react';
import './BusinessHome.css';

const defaultDate = new Date().toISOString().slice(0, 10);

const getDaysInMonth = (year, month) => new Date(year, month + 1, 0).getDate();

const BusinessHome = ({ token, onBack, onNavigateToOfferings }) => {
  const [user, setUser] = useState(null);
  const [business, setBusiness] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [selectedDate, setSelectedDate] = useState(defaultDate);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!token) return;

    const controller = new AbortController();

    const fetchBusinessData = async () => {
      setLoading(true);
      setError(null);

      try {
        // Get current user info
        const userResponse = await fetch('http://localhost:8000/users/me', {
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

        // Get business info for this owner
        const businessesResponse = await fetch('http://localhost:8000/business/', {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
          },
          signal: controller.signal,
        });

        if (businessesResponse.ok) {
          const businesses = await businessesResponse.json();
          // Find the business owned by this user
          const userBusiness = businesses.find(b => b.user_id === userData.id);
          if (userBusiness) {
            setBusiness(userBusiness);

            // Fetch bookings for all offerings of this business
            const offeringsResponse = await fetch(`http://localhost:8000/offerings/business/${userBusiness.id}`, {
              method: 'GET',
              headers: {
                Authorization: `Bearer ${token}`,
              },
              signal: controller.signal,
            });

            if (offeringsResponse.ok) {
              const offerings = await offeringsResponse.json();
              
              // Fetch bookings for each offering
              const allBookingsPromises = offerings.map(offering =>
                fetch(`http://localhost:8000/bookings/offering/${offering.id}`, {
                  method: 'GET',
                  headers: {
                    Authorization: `Bearer ${token}`,
                  },
                  signal: controller.signal,
                }).then(res => res.ok ? res.json() : [])
              );

              const allBookingsArrays = await Promise.all(allBookingsPromises);
              const allBookings = allBookingsArrays.flat().map(booking => {
                const slot = booking.slot || null;
                const startTime = slot?.start_time ? new Date(slot.start_time) : null;

                return {
                  ...booking,
                  slot,
                  date: startTime ? startTime.toISOString().slice(0, 10) : '',
                  time: startTime
                    ? startTime.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
                    : 'TBD',
                  status: 'Confirmed',
                };
              });

              setBookings(allBookings);
            }
          }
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
  }, [token]);

  useEffect(() => {
    if (bookings.length > 0 && !bookings.some((booking) => booking.date === selectedDate)) {
      setSelectedDate(bookings[0].date || defaultDate);
    }
  }, [bookings, selectedDate]);

  const currentDate = useMemo(() => new Date(selectedDate), [selectedDate]);
  const monthDays = useMemo(
    () => Array.from({ length: getDaysInMonth(currentDate.getFullYear(), currentDate.getMonth()) }, (_, index) => index + 1),
    [currentDate]
  );

  const selectedDateBookings = useMemo(
    () => bookings.filter((booking) => booking.date === selectedDate),
    [bookings, selectedDate]
  );

  // Group bookings by offering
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

  const monthLabel = currentDate.toLocaleString('default', { month: 'long', year: 'numeric' });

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
              {business ? business.business_name : 'Your Business'} - {user?.username}
            </div>
          </div>
          <div className="business-header-actions">
            <button type="button" className="view-offerings-button" onClick={onNavigateToOfferings}>
              View Offerings
            </button>
            <button type="button" className="back-button" onClick={onBack}>
              ← Back to search
            </button>
          </div>
        </div>

        <div className="business-content">
          <section className="calendar-panel">
            <div className="calendar-header">
              <div>
                <div className="calendar-title">{monthLabel}</div>
                <div className="calendar-subtitle">Select a day to view bookings</div>
              </div>
            </div>

            <div className="calendar-grid">
              {monthDays.map((day) => {
                const dateString = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                const hasBooking = bookingDates.has(dateString);
                return (
                  <button
                    key={day}
                    type="button"
                    className={`calendar-day ${selectedDate === dateString ? 'selected' : ''} ${hasBooking ? 'has-booking' : ''}`}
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
                        <li key={booking.id} className="booking-list-item">
                          <div className="booking-customer-info">
                            <span className="customer-name">Customer ID: {booking.customer_id}</span>
                            {booking.notes && <span className="booking-notes">"{booking.notes}"</span>}
                          </div>
                          <div className="booking-meta">
                            <span className="booking-time">{booking.time}</span>
                            <span className="booking-status confirmed">{booking.status}</span>
                          </div>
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