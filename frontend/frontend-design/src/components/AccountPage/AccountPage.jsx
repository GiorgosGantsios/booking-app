import React, { useMemo, useState } from 'react';
import './AccountPage.css';

const bookings = [
  {
    id: 1,
    date: '2026-06-07',
    time: '10:00 AM',
    business: 'Bluebird Studio',
    service: 'Haircut',
    status: 'Confirmed',
  },
  {
    id: 2,
    date: '2026-06-07',
    time: '1:30 PM',
    business: 'Maple Wellness',
    service: 'Massage',
    status: 'Confirmed',
  },
  {
    id: 3,
    date: '2026-06-09',
    time: '3:00 PM',
    business: 'Peak Fitness',
    service: 'Personal training',
    status: 'Pending',
  },
  {
    id: 4,
    date: '2026-06-12',
    time: '11:00 AM',
    business: 'Glow Dental',
    service: 'Dental cleaning',
    status: 'Confirmed',
  },
  {
    id: 5,
    date: '2026-06-15',
    time: '4:00 PM',
    business: 'Canvas Creative',
    service: 'Painting workshop',
    status: 'Confirmed',
  },
];

const monthDays = Array.from({ length: 28 }, (_, index) => index + 1);

const AccountPage = ({ onBack }) => {
  const [selectedDate, setSelectedDate] = useState('2026-06-07');
  const [showAll, setShowAll] = useState(false);

  const todayBookings = useMemo(
    () => bookings.filter((booking) => booking.date === selectedDate),
    [selectedDate]
  );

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
            <p className="account-detail-line"><strong>Name:</strong> Alex Parker</p>
            <p className="account-detail-line"><strong>Email:</strong> alex.parker@example.com</p>
            <p className="account-detail-line"><strong>Member since:</strong> Jan 2025</p>
          </div>
          <div className="upcoming-bookings-card">
            <div className="upcoming-title">Upcoming bookings</div>
            <div className="upcoming-value">{bookings.filter((booking) => booking.date >= '2026-06-07').length}</div>
            <div className="upcoming-note">Click any date to see bookings scheduled for that day.</div>
          </div>
        </div>

        <div className="account-content">
          <section className="calendar-panel">
            <div className="calendar-header">
              <div>
                <div className="calendar-title">June 2026</div>
                <div className="calendar-subtitle">Select a day to view bookings</div>
              </div>
              <button type="button" className="all-bookings-toggle" onClick={() => setShowAll((current) => !current)}>
                {showAll ? 'Hide all bookings' : 'View all bookings'}
              </button>
            </div>

            <div className="calendar-grid">
              {monthDays.map((day) => {
                const dateString = `2026-06-${String(day).padStart(2, '0')}`;
                const hasBooking = bookings.some((booking) => booking.date === dateString);
                return (
                  <button
                    key={day}
                    type="button"
                    className={`calendar-day ${selectedDate === dateString ? 'selected' : ''} ${hasBooking ? 'has-booking' : ''}`}
                    onClick={() => {
                      setSelectedDate(dateString);
                      setShowAll(false);
                    }}
                  >
                    <span>{day}</span>
                    {hasBooking && <span className="booking-dot" />}
                  </button>
                );
              })}
            </div>

            <div className="day-bookings-card">
              <div className="day-bookings-header">Bookings on {new Date(selectedDate).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}</div>
              {todayBookings.length > 0 ? (
                <ul className="booking-list">
                  {todayBookings.map((booking) => (
                    <li key={booking.id} className="booking-list-item">
                      <div>
                        <div className="booking-business">{booking.business}</div>
                        <div className="booking-service">{booking.service}</div>
                      </div>
                      <div className="booking-meta">
                        <span>{booking.time}</span>
                        <span className={`booking-status ${booking.status.toLowerCase()}`}>{booking.status}</span>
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
                {bookings.map((booking) => (
                  <article key={booking.id} className="all-booking-card">
                    <div className="all-booking-left">
                      <div className="booking-business">{booking.business}</div>
                      <div className="booking-service">{booking.service}</div>
                    </div>
                    <div className="all-booking-right">
                      <span className="booking-date">{new Date(booking.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
                      <span className={`booking-status ${booking.status.toLowerCase()}`}>{booking.status}</span>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};

export default AccountPage;
