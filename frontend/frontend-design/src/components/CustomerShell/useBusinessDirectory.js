import { useCallback, useEffect, useState } from 'react';

import { API_BASE_URL } from '../../config';
import { WEEKDAYS, weekdayKey } from './format';

// Loads every business with its offerings and derives what the customer
// screens compare on: the days it takes bookings, how many services it has and
// its lowest price. The API has no list-all-offerings route, so offerings are
// fetched per business; a business whose offerings fail to load keeps its row
// with dashes instead of taking the whole list down.
const summarise = (business, offerings) => {
  const days = new Set();
  (offerings || []).forEach((offering) =>
    (offering.available_days || []).forEach((day) => days.add(day.toLowerCase()))
  );
  const prices = (offerings || []).map((offering) => Number(offering.price)).filter((p) => !Number.isNaN(p));

  return {
    ...business,
    offerings,
    openDays: WEEKDAYS.filter((day) => days.has(day)),
    serviceCount: offerings ? offerings.length : null,
    fromPrice: prices.length ? Math.min(...prices) : null,
  };
};

const useBusinessDirectory = () => {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch(`${API_BASE_URL}/business/`);
        if (!response.ok) {
          const body = await response.json().catch(() => ({}));
          throw new Error(body.detail || 'Unable to load businesses');
        }
        const businesses = await response.json();

        const offeringLists = await Promise.all(
          businesses.map((business) =>
            fetch(`${API_BASE_URL}/offerings/business/${business.id}`)
              .then((res) => (res.ok ? res.json() : null))
              .catch(() => null)
          )
        );

        if (!cancelled) {
          setRows(businesses.map((business, index) => summarise(business, offeringLists[index])));
        }
      } catch (err) {
        if (!cancelled) setError(err.message || 'Unable to load businesses');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  return { rows, loading, error, retry, today: weekdayKey(new Date()) };
};

export default useBusinessDirectory;
