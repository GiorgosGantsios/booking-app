// Shared formatting for the customer screens, so a price or a duration reads
// the same on the list, the detail page and the booking panel.

export const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

const WEEKDAY_NAMES = {
  mon: 'Monday',
  tue: 'Tuesday',
  wed: 'Wednesday',
  thu: 'Thursday',
  fri: 'Friday',
  sat: 'Saturday',
  sun: 'Sunday',
};

// Date#getDay() starts the week on Sunday.
export const weekdayKey = (date) => WEEKDAYS[(date.getDay() + 6) % 7];

export const weekdayName = (key) => WEEKDAY_NAMES[key] || key;

export const formatPrice = (price) =>
  price == null || Number.isNaN(Number(price)) ? '—' : `$${Number(price).toFixed(2)}`;

export const formatDuration = (minutes) => {
  const total = Number(minutes);
  if (!total) return '—';
  const hours = Math.floor(total / 60);
  const mins = total % 60;
  if (!hours) return `${mins} min`;
  return mins ? `${hours} h ${mins} min` : `${hours} h`;
};

// Slot times arrive as naive local timestamps ("2026-11-03T09:00:00"), so the
// calendar keys them by their local date rather than going through UTC.
export const localDateKey = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export const formatDay = (date) =>
  date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });

export const formatTime = (date) =>
  date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
