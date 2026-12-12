import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import { formatDay, formatDuration, formatPrice, formatTime, localDateKey } from '../CustomerShell/format';
import './BookingPanel.css';

import { API_BASE_URL } from '../../config';

const WEEKDAY_HEADERS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const startOfMonth = (date) => new Date(date.getFullYear(), date.getMonth(), 1);

// Picks a day and a time for one offering and books it. Only slots that are
// still available and have not started yet are offered.
const BookingPanel = ({ offering, token }) => {
  const [slots, setSlots] = useState([]);
  const [loadingSlots, setLoadingSlots] = useState(true);
  const [slotsError, setSlotsError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedSlotId, setSelectedSlotId] = useState(null);
  const [currentMonth, setCurrentMonth] = useState(() => startOfMonth(new Date()));
  const [bookingNotes, setBookingNotes] = useState('');
  const [bookingState, setBookingState] = useState({
    confirmOpen: false,
    loading: false,
    error: null,
    success: null,
  });
  const confirmRef = useRef(null);

  useEffect(() => {
    const fetchSlots = async () => {
      setLoadingSlots(true);
      setSlotsError(null);

      try {
        const response = await fetch(`${API_BASE_URL}/slots/offering/${offering.id}`);
        if (!response.ok) {
          const body = await response.json();
          throw new Error(body.detail || 'Unable to load slots');
        }
        const data = await response.json();
        setSlots(data);
      } catch (err) {
        setSlotsError(err.message || 'Unable to load slots');
      } finally {
        setLoadingSlots(false);
      }
    };

    fetchSlots();
  }, [offering.id, attempt]);

  const openSlots = useMemo(() => {
    const now = new Date();
    return slots
      .filter((slot) => slot.is_available)
      .map((slot) => ({ ...slot, start: new Date(slot.start_time) }))
      .filter((slot) => slot.start >= now)
      .sort((a, b) => a.start - b.start);
  }, [slots]);

  const slotsByDate = useMemo(
    () =>
      openSlots.reduce((grouped, slot) => {
        const key = localDateKey(slot.start);
        (grouped[key] = grouped[key] || []).push(slot);
        return grouped;
      }, {}),
    [openSlots]
  );

  const nextSlot = openSlots[0];

  // Open the calendar on the month of the next opening rather than on a month
  // with nothing to book.
  useEffect(() => {
    if (nextSlot) setCurrentMonth(startOfMonth(nextSlot.start));
  }, [nextSlot]);

  const calendarDays = useMemo(() => {
    const days = [];
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const leading = (currentMonth.getDay() + 6) % 7; // weeks start on Monday
    const todayKey = localDateKey(new Date());

    for (let i = 0; i < leading; i += 1) days.push({ key: `blank-${i}` });
    for (let day = 1; day <= daysInMonth; day += 1) {
      const key = localDateKey(new Date(year, month, day));
      days.push({ key, day, open: Boolean(slotsByDate[key]), today: key === todayKey });
    }
    return days;
  }, [currentMonth, slotsByDate]);

  const monthLabel = currentMonth.toLocaleString(undefined, { month: 'long', year: 'numeric' });
  const openDaysThisMonth = calendarDays.filter((d) => d.open).length;

  const selectedDateSlots = selectedDate ? slotsByDate[selectedDate] || [] : [];
  const selectedSlot = selectedDateSlots.find((slot) => slot.id === selectedSlotId);

  const handleDateClick = (key) => {
    setSelectedDate(key);
    setSelectedSlotId(null);
    setBookingState((prev) => ({ ...prev, confirmOpen: false, error: null, success: null }));
  };

  const openConfirm = () => {
    if (!selectedSlot) return;
    setBookingState((prev) => ({ ...prev, confirmOpen: true, error: null }));
  };

  useEffect(() => {
    if (bookingState.confirmOpen) confirmRef.current?.focus();
  }, [bookingState.confirmOpen]);

  const closeConfirm = () => setBookingState((prev) => ({ ...prev, confirmOpen: false }));

  const handleConfirmBooking = async () => {
    if (!selectedSlot) return;
    setBookingState((prev) => ({ ...prev, loading: true, error: null, success: null }));

    try {
      const requestBody = { slot_id: selectedSlot.id };
      if (bookingNotes.trim()) requestBody.notes = bookingNotes.trim();

      const response = await fetch(`${API_BASE_URL}/bookings/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(requestBody),
      });

      const text = await response.text();
      let responseData = null;
      try {
        responseData = text ? JSON.parse(text) : null;
      } catch {
        responseData = null;
      }

      if (!response.ok) {
        throw new Error(responseData?.detail || text || response.statusText || 'Unable to confirm booking');
      }

      setBookingState({
        confirmOpen: false,
        loading: false,
        error: null,
        success: `${formatDay(selectedSlot.start)} at ${formatTime(selectedSlot.start)}`,
      });
      setSelectedSlotId(null);
      setSelectedDate(null);
      setBookingNotes('');
      setSlots((prevSlots) => prevSlots.filter((slot) => slot.id !== selectedSlot.id));
    } catch (err) {
      setBookingState({ confirmOpen: true, loading: false, error: err.message || 'Unable to confirm booking', success: null });
    }
  };

  const name = offering.name || offering.title;
  const summary = selectedSlot
    ? `${formatDay(selectedSlot.start)} at ${formatTime(selectedSlot.start)} · ${formatDuration(offering.duration)} · ${formatPrice(offering.price)}`
    : selectedDate
    ? 'Now choose a time.'
    : 'Choose a day, then a time.';

  return (
    <section className="bk-booking" aria-labelledby="bk-booking-title">
      <div className="bk-booking-head">
        <h2 id="bk-booking-title" className="bk-section-title">
          Book {name}
        </h2>
        <p className="bk-booking-meta num">
          {formatDuration(offering.duration)} · {formatPrice(offering.price)}
        </p>
      </div>

      {bookingState.success && (
        <div className="bk-notice bk-notice-positive" role="status">
          Booked for {bookingState.success}. You'll find it under <Link to="/account">My bookings</Link>.
        </div>
      )}

      {loadingSlots ? (
        <div className="bk-calendar" aria-busy="true">
          <span className="bk-skeleton" style={{ width: 180, height: 16 }} />
          <span className="bk-skeleton" style={{ height: 232, marginTop: 16 }} />
        </div>
      ) : slotsError ? (
        <div className="bk-notice bk-notice-negative">
          Couldn't load the times for {name}: {slotsError}.{' '}
          <button type="button" className="bk-link bk-link-button" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </button>
        </div>
      ) : openSlots.length === 0 ? (
        <div className="bk-empty">No open times for {name} right now. New times appear here as soon as the business adds them.</div>
      ) : (
        <>
          <p className="bk-next">
            Next opening <strong>{formatDay(nextSlot.start)}</strong> at{' '}
            <strong className="num">{formatTime(nextSlot.start)}</strong>
          </p>

          <div className="bk-calendar">
            <div className="bk-calendar-head">
              <span className="bk-calendar-month">{monthLabel}</span>
              <span className="bk-calendar-sum num">
                {openDaysThisMonth} {openDaysThisMonth === 1 ? 'day' : 'days'} with open times
              </span>
              <div className="bk-calendar-nav">
                <button
                  type="button"
                  className="bk-icon-button"
                  aria-label="Previous month"
                  onClick={() => setCurrentMonth((m) => new Date(m.getFullYear(), m.getMonth() - 1, 1))}
                >
                  <svg viewBox="0 0 20 20" aria-hidden="true">
                    <path d="M12 5l-5 5 5 5" />
                  </svg>
                </button>
                <button
                  type="button"
                  className="bk-icon-button"
                  aria-label="Next month"
                  onClick={() => setCurrentMonth((m) => new Date(m.getFullYear(), m.getMonth() + 1, 1))}
                >
                  <svg viewBox="0 0 20 20" aria-hidden="true">
                    <path d="M8 5l5 5-5 5" />
                  </svg>
                </button>
              </div>
            </div>

            <div className="bk-calendar-grid">
              {WEEKDAY_HEADERS.map((day) => (
                <span key={day} className="bk-calendar-weekday" aria-hidden="true">
                  {day}
                </span>
              ))}
              {calendarDays.map((item) =>
                item.day == null ? (
                  <span key={item.key} aria-hidden="true" />
                ) : (
                  <button
                    key={item.key}
                    type="button"
                    className={`bk-day num${item.open ? ' is-open' : ''}${selectedDate === item.key ? ' is-selected' : ''}${item.today ? ' is-today' : ''}`}
                    disabled={!item.open}
                    aria-pressed={selectedDate === item.key}
                    aria-label={`${new Date(`${item.key}T00:00:00`).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}${item.open ? `, ${slotsByDate[item.key].length} open times` : ', no open times'}`}
                    onClick={() => handleDateClick(item.key)}
                  >
                    {item.day}
                  </button>
                )
              )}
            </div>
          </div>

          {selectedDate && (
            <div className="bk-times">
              <h3 className="bk-times-title">
                Times on {formatDay(new Date(`${selectedDate}T00:00:00`))}
                <span className="bk-count num"> · {selectedDateSlots.length} open</span>
              </h3>
              <div className="bk-time-grid">
                {selectedDateSlots.map((slot) => (
                  <button
                    key={slot.id}
                    type="button"
                    className={`bk-time num${selectedSlotId === slot.id ? ' is-selected' : ''}`}
                    aria-pressed={selectedSlotId === slot.id}
                    onClick={() => setSelectedSlotId(slot.id)}
                  >
                    {formatTime(slot.start)}
                  </button>
                ))}
              </div>
            </div>
          )}

          {selectedSlot && token && (
            <div className="bk-field">
              <label htmlFor={`booking-notes-${offering.id}`}>Notes for {name} (optional)</label>
              <textarea
                id={`booking-notes-${offering.id}`}
                className="bk-input bk-textarea"
                value={bookingNotes}
                onChange={(event) => setBookingNotes(event.target.value)}
                placeholder="Anything they should know before you arrive"
              />
            </div>
          )}

          <div className="bk-booking-foot">
            <p className={`bk-summary num${selectedSlot ? ' is-ready' : ''}`}>{summary}</p>
            {token ? (
              <button
                type="button"
                className="bk-button bk-button-primary bk-book"
                disabled={!selectedSlot || bookingState.loading}
                onClick={openConfirm}
              >
                Book this time
              </button>
            ) : (
              <Link to="/login" className="bk-button bk-button-primary bk-book">
                Sign in to book
              </Link>
            )}
          </div>
        </>
      )}

      {bookingState.confirmOpen && selectedSlot && (
        <div className="bk-overlay" onClick={closeConfirm}>
          <div
            className="bk-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="bk-confirm-title"
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => event.key === 'Escape' && !bookingState.loading && closeConfirm()}
          >
            <h3 id="bk-confirm-title" className="bk-section-title">
              Confirm your booking
            </h3>
            <dl className="bk-dialog-facts">
              <dt>Service</dt>
              <dd>{name}</dd>
              <dt>When</dt>
              <dd className="num">
                {formatDay(selectedSlot.start)} at {formatTime(selectedSlot.start)}
              </dd>
              <dt>Length</dt>
              <dd className="num">{formatDuration(offering.duration)}</dd>
              <dt>Price</dt>
              <dd className="num">{formatPrice(offering.price)}</dd>
            </dl>
            {bookingState.error && <div className="bk-notice bk-notice-negative">{bookingState.error}</div>}
            <div className="bk-dialog-actions">
              <button type="button" className="bk-button bk-button-ghost" onClick={closeConfirm} disabled={bookingState.loading}>
                Cancel
              </button>
              <button
                ref={confirmRef}
                type="button"
                className="bk-button bk-button-primary"
                onClick={handleConfirmBooking}
                disabled={bookingState.loading}
              >
                {bookingState.loading ? 'Booking…' : 'Confirm booking'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

export default BookingPanel;
