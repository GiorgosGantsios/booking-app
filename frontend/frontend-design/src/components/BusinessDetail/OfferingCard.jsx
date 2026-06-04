import React, { useState, useMemo } from 'react';
import './OfferingCard.css';

// Mock slots data - in production this would come from the backend
const getMockSlotsForOffering = (offeringId) => {
  const slots = [];
  const today = new Date();
  const timeSlots = ['9:00 AM', '10:00 AM', '11:00 AM', '12:00 PM', '1:00 PM', '2:00 PM', '3:00 PM', '4:00 PM', '5:00 PM'];
  
  for (let i = 0; i < 30; i++) {
    const date = new Date(today);
    date.setDate(date.getDate() + i);
    // Mock: some days have slots, some don't
    const hasSlots = (date.getDate() % 3) !== 0;
    if (hasSlots) {
      // Generate random available time slots for this day
      const availableSlots = timeSlots.filter(() => Math.random() > 0.4);
      availableSlots.forEach((time) => {
        slots.push({
          id: offeringId * 1000 + i * 100 + timeSlots.indexOf(time),
          offering_id: offeringId,
          date: date.toISOString().split('T')[0],
          time,
          available_slots: Math.floor(Math.random() * 5) + 1,
        });
      });
    }
  }
  return slots;
};

const OfferingCard = ({ offering }) => {
  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedTime, setSelectedTime] = useState(null);
  const [currentMonth, setCurrentMonth] = useState(new Date());

    const slots = useMemo(
        () => getMockSlotsForOffering(offering.id),
        [offering.id]
    );

    const getAvailableDates = () => {
      const availableDates = new Set();

      slots.forEach((slot) => {
        if (slot.available_slots > 0) {
          availableDates.add(slot.date);
        }
      });

      return availableDates;
    };

const selectedDateTimeSlots = selectedDate
  ? slots.filter(
      (slot) =>
        slot.date === selectedDate &&
        slot.available_slots > 0
    )
  : [];

  const availableDates = getAvailableDates();


  // Generate calendar days
  const getDaysInMonth = (date) => {
    return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  };

  const getFirstDayOfMonth = (date) => {
    return new Date(date.getFullYear(), date.getMonth(), 1).getDay();
  };

  const calendarDays = [];
  const daysInMonth = getDaysInMonth(currentMonth);
  const firstDay = getFirstDayOfMonth(currentMonth);

  for (let i = 0; i < firstDay; i++) {
    calendarDays.push(null);
  }
  for (let i = 1; i <= daysInMonth; i++) {
    calendarDays.push(i);
  }

  const handlePrevMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1));
  };

  const handleNextMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1));
  };

    const handleDateClick = (day) => {
      const dateString =
        `${currentMonth.getFullYear()}-` +
        `${String(currentMonth.getMonth() + 1).padStart(2, '0')}-` +
        `${String(day).padStart(2, '0')}`;

      if (availableDates.has(dateString)) {
        setSelectedDate(dateString);
        setSelectedTime(null);
      }
    };

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthYear = `${monthNames[currentMonth.getMonth()]} ${currentMonth.getFullYear()}`;

  return (
    <div className="offering-card">
      <div className="offering-header">
        <h3 className="offering-title">{offering.title}</h3>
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

      <div className="calendar-section">
        <div className="calendar-header">
          <button type="button" className="calendar-nav-btn" onClick={handlePrevMonth}>
            ←
          </button>
          <span className="calendar-month">{monthYear}</span>
          <button type="button" className="calendar-nav-btn" onClick={handleNextMonth}>
            →
          </button>
        </div>

        <div className="calendar">
          <div className="weekdays">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
              <div key={day} className="weekday">
                {day}
              </div>
            ))}
          </div>
          <div className="calendar-days">
            {calendarDays.map((day, index) => {
              if (day === null) {
                return (
                  <div
                    key={`empty-${index}`}
                    className="calendar-day empty"
                  />
                );
              }
            
              const dateString =
                `${currentMonth.getFullYear()}-` +
                `${String(currentMonth.getMonth() + 1).padStart(2, '0')}-` +
                `${String(day).padStart(2, '0')}`;
            
              return (
                <button
                  key={day}
                  type="button"
                  className={`calendar-day ${
                    availableDates.has(dateString)
                      ? 'available'
                      : 'unavailable'
                  } ${
                    selectedDate === dateString
                      ? 'selected'
                      : ''
                  }`}
                  onClick={() => handleDateClick(day)}
                  disabled={!availableDates.has(dateString)}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>


        {selectedDate && (
          <div className="selected-date-section">
            <div className="selected-date-info">
                <p>
                    Selected:{' '}
                    {new Date(selectedDate).toLocaleDateString()}
                </p>
            </div>

            {selectedDateTimeSlots.length > 0 ? (
              <div className="time-slots-section">
                <div className="time-slots-label">Available times:</div>
                <div className="time-slots-list">
                  {selectedDateTimeSlots.map((slot) => (
                    <button
                      key={slot.id}
                      type="button"
                      className={`time-slot-button ${selectedTime === slot.id ? 'selected' : ''}`}
                      onClick={() => setSelectedTime(slot.id)}
                    >
                      {slot.time}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="no-slots-message">No available times for this date</div>
            )}
          </div>
        )}
      </div>

      <button 
        type="button" 
        className="book-button"
        disabled={!selectedDate || !selectedTime}
      >
        Book Now
      </button>
    </div>
  );
};

export default OfferingCard;
