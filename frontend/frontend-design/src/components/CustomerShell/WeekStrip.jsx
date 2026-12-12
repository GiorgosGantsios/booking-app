import { WEEKDAYS, weekdayKey, weekdayName } from './format';

const LETTERS = { mon: 'M', tue: 'T', wed: 'W', thu: 'T', fri: 'F', sat: 'S', sun: 'S' };

// Monday to Sunday, with the days a business (or one service) takes bookings
// filled in the accent tint. Today's letter is set in ink so "open today" can
// be read straight off the strip.
const WeekStrip = ({ days }) => {
  const open = new Set(days || []);
  const today = weekdayKey(new Date());
  const label = open.size
    ? `Takes bookings on ${WEEKDAYS.filter((d) => open.has(d)).map(weekdayName).join(', ')}`
    : 'No booking days set';

  return (
    <span className="bk-week" role="img" aria-label={label} title={label}>
      {WEEKDAYS.map((day) => (
        <span
          key={day}
          className={`bk-week-day${open.has(day) ? ' is-open' : ''}${day === today ? ' is-today' : ''}`}
        >
          {LETTERS[day]}
        </span>
      ))}
    </span>
  );
};

export default WeekStrip;
