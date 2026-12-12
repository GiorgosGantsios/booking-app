import React, { useState } from 'react';
import { Link } from 'react-router-dom';

import CustomerShell from '../CustomerShell/CustomerShell';
import WeekStrip from '../CustomerShell/WeekStrip';
import useBusinessDirectory from '../CustomerShell/useBusinessDirectory';
import { formatPrice } from '../CustomerShell/format';
import './AuthPage.css';
// Legacy rules: .back-button here is still matched by the business-owner
// screens, so the file stays imported.
import './LoginSignup.css';
import { API_BASE_URL } from '../../config';

const COPY = {
  login: {
    title: 'Sign in',
    subline: 'Sign in to book a time and see your bookings.',
    submit: 'Sign in',
    busy: 'Signing in…',
  },
  signup: {
    title: 'Create an account',
    subline: 'Book as a customer, or list your own business and take bookings.',
    submit: 'Create account',
    busy: 'Creating account…',
  },
};

const LoginSignup = ({ onLoginSuccess }) => {
  const [mode, setMode] = useState('login');

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isCustomer, setIsCustomer] = useState(true);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [created, setCreated] = useState(null);

  const { rows, loading: loadingDirectory } = useBusinessDirectory();
  const bookable = rows.filter((row) => row.serviceCount > 0).slice(0, 5);

  const switchMode = (newMode, { keepUsername = false } = {}) => {
    setMode(newMode);
    if (!keepUsername) setUsername('');
    setEmail('');
    setPassword('');
    setIsCustomer(true);
    setError(null);
    if (newMode === 'signup') setCreated(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    setLoading(true);
    setError(null);

    try {
      let response;
      let data;

      if (mode === 'login') {
        response = await fetch(`${API_BASE_URL}/users/login`, {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: new URLSearchParams({
            grant_type: 'password',
            username,
            password,
          }).toString(),
        });

        data = await response.json();

        if (!response.ok) {
          throw new Error(data.detail || 'Login failed');
        }

        if (onLoginSuccess) {
          onLoginSuccess(data.access_token);
        }
      } else {
        response = await fetch(`${API_BASE_URL}/users/register`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            username,
            email: email || null,
            password,
            is_customer: isCustomer,
          }),
        });

        const responseText = await response.text();
        try {
          data = JSON.parse(responseText);
        } catch (e) {
          data = { detail: responseText };
        }

        if (!response.ok) {
          let errorMessage = 'Signup failed';

          if (typeof data.detail === 'string') {
            errorMessage = data.detail;
          } else if (Array.isArray(data.detail)) {
            errorMessage = data.detail.map((err) => err.msg).join(', ');
          } else if (typeof data === 'string') {
            errorMessage = data;
          }

          throw new Error(errorMessage);
        }

        setCreated(username);
        switchMode('login', { keepUsername: true });
      }
    } catch (err) {
      setError(err.message || 'Request failed');
    } finally {
      setLoading(false);
    }
  };

  const copy = COPY[mode];

  return (
    <CustomerShell>
      <div className="bk-auth">
        <section className="bk-auth-form-col" aria-labelledby="bk-auth-title">
          <h1 id="bk-auth-title" className="bk-title">
            {copy.title}
          </h1>
          <p className="bk-subline">{copy.subline}</p>

          <div className="bk-segmented" role="group" aria-label="Sign in or create an account">
            <button
              type="button"
              aria-pressed={mode === 'login'}
              className={mode === 'login' ? 'is-active' : ''}
              onClick={() => switchMode('login')}
            >
              Sign in
            </button>
            <button
              type="button"
              aria-pressed={mode === 'signup'}
              className={mode === 'signup' ? 'is-active' : ''}
              onClick={() => switchMode('signup')}
            >
              Create account
            </button>
          </div>

          {created && mode === 'login' && (
            <div className="bk-notice bk-notice-positive" role="status">
              Account created for {created}. Enter your password to sign in.
            </div>
          )}

          <form className="bk-auth-form" onSubmit={handleSubmit}>
            <div className="bk-field">
              <label htmlFor="bk-username">Username</label>
              <input
                id="bk-username"
                className="bk-input"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </div>

            {mode === 'signup' && (
              <div className="bk-field">
                <label htmlFor="bk-email">
                  Email <span className="bk-optional">(optional)</span>
                </label>
                <input
                  id="bk-email"
                  className="bk-input"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            )}

            <div className="bk-field">
              <label htmlFor="bk-password">Password</label>
              <input
                id="bk-password"
                className="bk-input"
                type="password"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            {mode === 'signup' && (
              <fieldset className="bk-field bk-account-type">
                <legend>I'm signing up as</legend>
                <div className="bk-choice-row">
                  <label className={`bk-choice${isCustomer ? ' is-active' : ''}`}>
                    <input type="radio" name="account-type" checked={isCustomer} onChange={() => setIsCustomer(true)} />
                    <span className="bk-choice-title">A customer</span>
                    <span className="bk-choice-sub">I want to book times</span>
                  </label>
                  <label className={`bk-choice${!isCustomer ? ' is-active' : ''}`}>
                    <input type="radio" name="account-type" checked={!isCustomer} onChange={() => setIsCustomer(false)} />
                    <span className="bk-choice-title">A business owner</span>
                    <span className="bk-choice-sub">I want to take bookings</span>
                  </label>
                </div>
              </fieldset>
            )}

            {error && (
              <div className="bk-notice bk-notice-negative" role="alert">
                {error}
              </div>
            )}

            <button type="submit" className="bk-button bk-button-primary bk-auth-submit" disabled={loading}>
              {loading ? copy.busy : copy.submit}
            </button>
          </form>
        </section>

        <aside className="bk-auth-aside" aria-labelledby="bk-auth-aside-title">
          <h2 id="bk-auth-aside-title" className="bk-section-title">
            Businesses you can book
          </h2>
          <ul className="bk-auth-list">
            {loadingDirectory
              ? Array.from({ length: 4 }, (_, i) => (
                  <li key={i} aria-hidden="true">
                    <span className="bk-skeleton" style={{ width: 140 }} />
                    <span className="bk-skeleton" style={{ width: 166, height: 22 }} />
                  </li>
                ))
              : bookable.map((row) => (
                  <li key={row.id}>
                    <span className="bk-auth-biz">
                      <Link to={`/business/${row.id}`} className="bk-auth-biz-name">
                        {row.business_name}
                      </Link>
                      <span className="bk-auth-biz-meta num">
                        {[row.location, `from ${formatPrice(row.fromPrice)}`].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                    <WeekStrip days={row.openDays} />
                  </li>
                ))}
          </ul>
          <Link to="/" className="bk-button bk-button-outline bk-auth-browse">
            Browse all businesses
          </Link>
        </aside>
      </div>
    </CustomerShell>
  );
};

export default LoginSignup;
