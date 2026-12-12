import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import CustomerShell from '../CustomerShell/CustomerShell';
import WeekStrip from '../CustomerShell/WeekStrip';
import useBusinessDirectory from '../CustomerShell/useBusinessDirectory';
import { formatPrice, weekdayName } from '../CustomerShell/format';
import './MainPage.css';

const SORTS = {
  name: (a, b) => (a.business_name || '').localeCompare(b.business_name || ''),
  price: (a, b) => (a.fromPrice ?? Infinity) - (b.fromPrice ?? Infinity),
};

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

// The screen's question: where can I book, and from what price?
const MainPage = () => {
  const navigate = useNavigate();
  const { rows, loading, error, retry, today } = useBusinessDirectory();
  const [searchTerm, setSearchTerm] = useState('');
  const [view, setView] = useState('all');
  const [sort, setSort] = useState('name');

  const searched = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((row) =>
      [row.business_name, row.location, row.description].some((field) =>
        (field || '').toLowerCase().includes(term)
      )
    );
  }, [rows, searchTerm]);

  // Tab counts follow the search, so they always describe what the tab shows.
  const openToday = useMemo(() => searched.filter((row) => row.openDays.includes(today)), [searched, today]);
  const visible = useMemo(
    () => [...(view === 'today' ? openToday : searched)].sort(SORTS[sort]),
    [view, openToday, searched, sort]
  );

  const totalOpenToday = rows.filter((row) => row.openDays.includes(today)).length;

  return (
    <CustomerShell>
      <div className="bk-list">
        <div className="bk-list-head">
          <h1 className="bk-title">Businesses</h1>
          <p className="bk-subline">
            {loading
              ? 'Loading the businesses you can book…'
              : error
              ? 'The list could not be loaded.'
              : `${plural(rows.length, 'business', 'businesses')}, ${totalOpenToday} taking bookings today (${weekdayName(today)}).`}
          </p>
        </div>

        <div className="bk-tabs" role="group" aria-label="Which businesses to show">
          {[
            { id: 'all', label: 'All', count: searched.length },
            { id: 'today', label: 'Taking bookings today', count: openToday.length },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={view === tab.id}
              className={`bk-tab${view === tab.id ? ' is-active' : ''}`}
              onClick={() => setView(tab.id)}
            >
              {tab.label}
              <span className="bk-tab-count num">{loading ? '' : tab.count}</span>
            </button>
          ))}
        </div>

        <div className="bk-toolbar">
          <label className="bk-search">
            <span className="bk-visually-hidden">Search businesses</span>
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <circle cx="9" cy="9" r="5.5" />
              <path d="M13 13l4 4" />
            </svg>
            <input
              className="bk-input"
              type="search"
              placeholder="Search by name, place or description"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
            />
          </label>

          <div className="bk-toolbar-right">
            <span className="bk-count num">{loading ? '' : `${plural(visible.length, 'result', 'results')}`}</span>
            <label className="bk-sort">
              <span>Sort by</span>
              <select className="bk-input" value={sort} onChange={(event) => setSort(event.target.value)}>
                <option value="name">Name</option>
                <option value="price">Lowest price</option>
              </select>
            </label>
          </div>
        </div>

        {error ? (
          <div className="bk-notice bk-notice-negative bk-list-error">
            Couldn't load businesses: {error}.{' '}
            <button type="button" className="bk-link bk-link-button" onClick={retry}>
              Try again
            </button>
          </div>
        ) : !loading && visible.length === 0 ? (
          <div className="bk-empty">
            {searchTerm
              ? `No business matches “${searchTerm.trim()}”${view === 'today' ? ' among those taking bookings today' : ''}.`
              : view === 'today'
              ? `No business takes bookings on ${weekdayName(today)}s.`
              : 'No businesses have signed up yet.'}
            {(searchTerm || view === 'today') && (
              <div>
                <button
                  type="button"
                  className="bk-button bk-button-outline"
                  onClick={() => {
                    setSearchTerm('');
                    setView('all');
                  }}
                >
                  Show all businesses
                </button>
              </div>
            )}
          </div>
        ) : (
          <table className="bk-table">
            <thead>
              <tr>
                <th scope="col">Business</th>
                <th scope="col">Location</th>
                <th scope="col">Booking days</th>
                <th scope="col" className="is-num">Services</th>
                <th scope="col" className="is-num">From</th>
                <th scope="col">
                  <span className="bk-visually-hidden">Open</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {loading
                ? Array.from({ length: 5 }, (_, i) => (
                    <tr key={i} className="is-loading" aria-hidden="true">
                      <td className="bk-cell-name">
                        <div className="bk-name-cell">
                          <span className="bk-monogram" />
                          <span className="bk-name-block">
                            <span className="bk-skeleton" style={{ width: 140 }} />
                            <span className="bk-skeleton" style={{ width: 200, marginTop: 8 }} />
                          </span>
                        </div>
                      </td>
                      <td className="bk-cell-location">
                        <span className="bk-skeleton" style={{ width: 90 }} />
                      </td>
                      <td className="bk-cell-days">
                        <span className="bk-skeleton" style={{ width: 166, height: 22 }} />
                      </td>
                      <td className="is-num bk-cell-services">
                        <span className="bk-skeleton" style={{ width: 20, marginLeft: 'auto' }} />
                      </td>
                      <td className="is-num bk-cell-price">
                        <span className="bk-skeleton" style={{ width: 56, marginLeft: 'auto' }} />
                      </td>
                      <td className="bk-cell-go" />
                    </tr>
                  ))
                : visible.map((row) => (
                    <tr key={row.id} onClick={() => navigate(`/business/${row.id}`)}>
                      <td className="bk-cell-name">
                        <div className="bk-name-cell">
                        <span className="bk-monogram" aria-hidden="true">
                          {(row.business_name || '?').trim().charAt(0)}
                        </span>
                        <span className="bk-name-block">
                          <Link
                            to={`/business/${row.id}`}
                            className="bk-row-link"
                            onClick={(event) => event.stopPropagation()}
                          >
                            {row.business_name}
                          </Link>
                          {row.description && row.description !== row.business_name && (
                            <span className="bk-row-sub">{row.description}</span>
                          )}
                        </span>
                        </div>
                      </td>
                      <td className="bk-cell-location">{row.location || '—'}</td>
                      <td className="bk-cell-days">
                        <WeekStrip days={row.openDays} />
                      </td>
                      <td className="is-num bk-cell-services num">
                        {row.serviceCount == null ? '—' : row.serviceCount}
                        <span className="bk-unit"> {row.serviceCount === 1 ? 'service' : 'services'}</span>
                      </td>
                      <td className="is-num bk-cell-price num">{formatPrice(row.fromPrice)}</td>
                      <td className="bk-cell-go" aria-hidden="true">
                        <svg viewBox="0 0 20 20">
                          <path d="M8 5l5 5-5 5" />
                        </svg>
                      </td>
                    </tr>
                  ))}
            </tbody>
          </table>
        )}
      </div>
    </CustomerShell>
  );
};

export default MainPage;
