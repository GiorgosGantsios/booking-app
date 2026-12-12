import React, { useEffect, useState } from 'react';
import './BusinessAnalytics.css';
import BusinessSwitcher from '../BusinessSwitcher/BusinessSwitcher';
import BusinessNav from '../BusinessNav/BusinessNav';
import TrendChart from './TrendChart';
import OfferingBarChart from './OfferingBarChart';
import { useAppContext } from '../../context/AppContext';

const RANGE_PRESETS = [7, 30, 90];

const formatCompact = (value) => {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return Number.isInteger(value) ? value.toLocaleString('en-US') : value.toFixed(0);
};
const formatCount = (value) => formatCompact(value ?? 0);
const formatCurrency = (value) => `$${formatCompact(value ?? 0)}`;

const BusinessAnalytics = ({ onBack, onCreateNewBusiness, ...nav }) => {
  const {
    apiBaseUrl, token, myBusinesses, activeBusinessId, setActiveBusinessId, activeBusiness,
  } = useAppContext();

  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showTable, setShowTable] = useState(false);

  useEffect(() => {
    if (!token || !activeBusinessId) {
      setLoading(false);
      return;
    }

    const controller = new AbortController();

    const fetchAnalytics = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(`${apiBaseUrl}/business/${activeBusinessId}/analytics?days=${days}`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (response.ok) {
          setData(await response.json());
        } else {
          const err = await response.json().catch(() => null);
          throw new Error(err?.detail || 'Unable to load analytics');
        }
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError(err.message || 'Unable to load analytics');
        }
      } finally {
        setLoading(false);
      }
    };

    fetchAnalytics();
    return () => controller.abort();
  }, [token, activeBusinessId, days, apiBaseUrl]);

  if (myBusinesses.length === 0) {
    return (
      <div className="business-analytics-container">
        <div className="business-analytics-card">
          <p>You don't have any businesses yet.</p>
          <button type="button" className="back-button" onClick={onBack}>← Back to Dashboard</button>
        </div>
      </div>
    );
  }

  const bookingPoints = data?.daily.map((d) => ({ date: d.date, value: d.bookings })) || [];
  const revenuePoints = data?.daily.map((d) => ({ date: d.date, value: d.revenue })) || [];
  const offeringRows = (data?.by_offering || []).map((o) => ({
    id: o.offering_id,
    name: o.name,
    value: o.revenue,
    formattedValue: formatCurrency(o.revenue),
  }));

  return (
    <div className="business-analytics-container">
      <div className="business-analytics-card">
        <div className="analytics-header">
          <div>
            <div className="analytics-title">Analytics</div>
            <div className="analytics-subtitle">{activeBusiness?.business_name || 'Your Business'}</div>
            <BusinessSwitcher
              businesses={myBusinesses}
              activeBusinessId={activeBusinessId}
              onSwitch={setActiveBusinessId}
              onCreateNew={onCreateNewBusiness}
            />
          </div>
          <button type="button" className="back-button" onClick={onBack}>← Back to Dashboard</button>
        </div>

        <BusinessNav active="analytics" {...nav} />

        <div className="analytics-toolbar">
          <div className="range-presets">
            {RANGE_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                className={`range-preset-button ${days === preset ? 'active' : ''}`}
                onClick={() => setDays(preset)}
              >
                Last {preset}d
              </button>
            ))}
          </div>
          <button type="button" className="table-toggle-button" onClick={() => setShowTable((v) => !v)}>
            {showTable ? 'View as chart' : 'View as table'}
          </button>
        </div>

        {error && <div className="error-message">{error}</div>}

        {loading && !data ? (
          <div className="analytics-loading">Loading analytics…</div>
        ) : data ? (
          <>
            <div className="analytics-kpi-row">
              <div className="kpi-tile">
                <div className="kpi-label">Bookings (last {days}d)</div>
                <div className="kpi-value">{formatCount(data.total_bookings)}</div>
              </div>
              <div className="kpi-tile">
                <div className="kpi-label">Revenue (last {days}d)</div>
                <div className="kpi-value">{formatCurrency(data.total_revenue)}</div>
              </div>
              <div className="kpi-tile kpi-tile-upcoming">
                <div className="kpi-label">Upcoming bookings (next {days}d)</div>
                <div className="kpi-value">{formatCount(data.upcoming_bookings)}</div>
              </div>
              <div className="kpi-tile kpi-tile-upcoming">
                <div className="kpi-label">Upcoming revenue (next {days}d)</div>
                <div className="kpi-value">{formatCurrency(data.upcoming_revenue)}</div>
              </div>
            </div>

            {showTable ? (
              <div className="analytics-table-wrap">
                <table className="analytics-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Bookings</th>
                      <th>Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.daily.map((d) => (
                      <tr key={d.date}>
                        <td>{new Date(`${d.date}T00:00:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</td>
                        <td>{d.bookings}</td>
                        <td>${d.revenue.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="trend-chart-grid">
                <TrendChart title="Bookings per day" points={bookingPoints} formatValue={formatCount} />
                <TrendChart title="Revenue per day" points={revenuePoints} formatValue={formatCurrency} />
              </div>
            )}

            <div className="offering-breakdown">
              <div className="offering-breakdown-title">Revenue by offering (last {days}d)</div>
              {offeringRows.length > 0 ? (
                <OfferingBarChart rows={offeringRows} />
              ) : (
                <div className="no-analytics-data">No completed bookings in this range yet.</div>
              )}
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
};

export default BusinessAnalytics;
