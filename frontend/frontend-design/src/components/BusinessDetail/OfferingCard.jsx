import React, { useEffect, useMemo, useState } from 'react';
import './OfferingCard.css';

const API_BASE_URL = process.env.REACT_APP_API_BASE_URL || 'http://localhost:8000';

const formatDateKey = (dateString) => {
  const date = new Date(dateString);
  return date.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
};

const formatTime = (dateString) => {
  const date = new Date(dateString);
  return date.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });
};

const OfferingCard = ({ offering, token }) => {
  const [slots, setSlots] = useState([]);
  const [loadingSlots, setLoadingSlots] = useState(true);
  const [slotsError, setSlotsError] = useState(null);
  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedSlotId, setSelectedSlotId] = useState(null);
  const [currentMonth] = useState(new Date());
  const [bookingNotes, setBookingNotes] = useState('');
  const [bookingState, setBookingState] = useState({
    confirmOpen: false,
    loading: false,
    error: null,
    success: null,
  });

  useEffect(() => {
    const fetchSlots = async () => {
      setLoadingSlots(true);
      setSlotsError(null);
      setSelectedDate(null);
      setSelectedSlotId(null);
      setBookingState({ confirmOpen: false, loading: false, error: null, success: null });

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
  }, [offering.id]);

  const availableSlots = useMemo(
    () => slots.filter((slot) => slot.is_available),
    [slots]
  );

  const slotsByDate = useMemo(() => {
    return availableSlots.reduce((grouped, slot) => {
      const date = new Date(slot.start_time).toISOString().split('T')[0];
      if (!grouped[date]) grouped[date] = [];
      grouped[date].push(slot);
      return grouped;
    }, {});
  }, [availableSlots]);

  const weekdaysOrder = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

  const availableDates = useMemo(
    () => Object.keys(slotsByDate).sort((a, b) => new Date(a) - new Date(b)),
    [slotsByDate]
  );

  const allowedWeekdays = useMemo(
    () => new Set((offering.available_days || []).map((day) => day.toLowerCase())),
    [offering.available_days]
  );

  const availableDatesSet = useMemo(() => new Set(availableDates), [availableDates]);

  const calendarDays = useMemo(() => {
    const days = [];
    const monthStart = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
    const daysInMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0).getDate();
    const firstDay = monthStart.getDay();

    const isValidWeekday = (dateString) => {
      const weekdayKey = weekdaysOrder[new Date(dateString).getDay()];
      return allowedWeekdays.size === 0 ? true : allowedWeekdays.has(weekdayKey);
    };

    const canClickDate = (dateString) => isValidWeekday(dateString) && availableDatesSet.has(dateString);

    for (let i = 0; i < firstDay; i += 1) {
      days.push({ type: 'empty', key: `empty-${i}` });
    }

    for (let day = 1; day <= daysInMonth; day += 1) {
      const dateString = `${currentMonth.getFullYear()}-${String(currentMonth.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const enabled = canClickDate(dateString);
      days.push({ type: 'day', day, dateString, enabled });
    }

    return days;
  }, [currentMonth, availableDatesSet, allowedWeekdays]);

  const selectedDateSlots = selectedDate ? slotsByDate[selectedDate] || [] : [];
  const selectedSlot = selectedDateSlots.find((slot) => slot.id === selectedSlotId);

  const handleDateClick = (date) => {
    setSelectedDate(date);
    setSelectedSlotId(null);
    setBookingState((prev) => ({ ...prev, confirmOpen: false, error: null, success: null }));
  };

  const handleBookNow = () => {
    if (!selectedSlot) return;
    if (!token) {
      setBookingState((prev) => ({ ...prev, error: 'Please log in to make a booking.' }));
      return;
    }
    setBookingState((prev) => ({ ...prev, confirmOpen: true, error: null }));
  };

  const handleConfirmBooking = async () => {
    if (!selectedSlot) return;
    setBookingState((prev) => ({ ...prev, loading: true, error: null, success: null }));

    try {
      const requestBody = {
        slot_id: selectedSlot.id,
      };

      if (bookingNotes.trim()) {
        requestBody.notes = bookingNotes.trim();
      }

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

      setBookingState({ confirmOpen: false, loading: false, error: null, success: 'Booking confirmed!' });
      setSelectedSlotId(null);
      setSelectedDate(null);
      setBookingNotes('');
      setSlots((prevSlots) => prevSlots.filter((slot) => slot.id !== selectedSlot.id));
    } catch (err) {
      setBookingState({ confirmOpen: true, loading: false, error: err.message || 'Unable to confirm booking', success: null });
    }
  };

  return (
    <div className="offering-card">
      <div className="offering-header">
        <h3 className="offering-title">{offering.name || offering.title}</h3>
      </div>

      <div className="offering-details">
        <div className="detail-row">
          <span className="detail-label">Price:</span>
          <span className="detail-value">${offering.price}</span>
        </div>
        <div className="detail-row">
          <span className="detail-label">Duration:</span>
          <span className="detail-value">{offering.duration} min</span>
        </div>
      </div>

      <div className="schedule-section">
        <div className="schedule-header">Schedule</div>

        {loadingSlots ? (
          <div className="schedule-loading">Loading schedule…</div>
        ) : slotsError ? (
          <div className="schedule-error">{slotsError}</div>
        ) : availableDates.length === 0 ? (
          <div className="schedule-empty">No available slots for this offering.</div>
        ) : (
          <div className="schedule-body">
            <div className="calendar">
              <div className="weekdays">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
                  <div key={day} className="weekday">
                    {day}
                  </div>
                ))}
              </div>
              <div className="calendar-days">
                {calendarDays.map((item) =>
                  item.type === 'empty' ? (
                    <div key={item.key} className="calendar-day empty" />
                  ) : (
                    <button
                      key={item.dateString}
                      type="button"
                      className={`calendar-day ${item.enabled ? 'available' : 'unavailable'} ${selectedDate === item.dateString ? 'selected' : ''}`}
                      onClick={() => item.enabled && handleDateClick(item.dateString)}
                      disabled={!item.enabled}
                      aria-disabled={!item.enabled}
                    >
                      {item.day}
                    </button>
                  )
                )}
              </div>
            </div>

            {selectedDate && (
              <>
                <div className="schedule-times">
                  {selectedDateSlots.length > 0 ? (
                    selectedDateSlots.map((slot) => (
                      <button
                        key={slot.id}
                        type="button"
                        className={`time-slot-button ${selectedSlotId === slot.id ? 'selected' : ''}`}
                        onClick={() => setSelectedSlotId(slot.id)}
                      >
                        {formatTime(slot.start_time)}
                      </button>
                    ))
                  ) : (
                    <div className="schedule-empty">No available times for this date.</div>
                  )}
                </div>

                {selectedSlotId && (
                  <div className="booking-notes-section">
                    <label htmlFor={`booking-notes-${offering.id}`} className="booking-notes-label">
                      Notes for the provider
                    </label>
                    <textarea
                      id={`booking-notes-${offering.id}`}
                      value={bookingNotes}
                      onChange={(event) => setBookingNotes(event.target.value)}
                      placeholder="Add any requests or details..."
                      className="booking-notes-input"
                    />
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {bookingState.error && <div className="booking-error">{bookingState.error}</div>}
      {bookingState.success && <div className="booking-success">{bookingState.success}</div>}

      <button
        type="button"
        className="book-button"
        disabled={!selectedDate || !selectedSlotId || bookingState.loading}
        onClick={handleBookNow}
      >
        Book Now
      </button>

      {bookingState.confirmOpen && selectedSlot && (
        <div className="booking-confirmation-overlay">
          <div className="booking-confirmation-card">
            <h4>Confirm booking</h4>
            <p>
              Book {offering.name || offering.title} on{' '}
              <strong>{formatDateKey(selectedDate)}</strong> at{' '}
              <strong>{formatTime(selectedSlot.start_time)}</strong>?
            </p>
            <div className="booking-confirmation-actions">
              <button type="button" className="confirm-button action-button" onClick={handleConfirmBooking} disabled={bookingState.loading}>
                {bookingState.loading ? 'Confirming…' : 'Confirm'}
              </button>
              <button
                type="button"
                className="cancel-button action-button secondary-button"
                onClick={() => setBookingState((prev) => ({ ...prev, confirmOpen: false }))}
                disabled={bookingState.loading}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default OfferingCard;
