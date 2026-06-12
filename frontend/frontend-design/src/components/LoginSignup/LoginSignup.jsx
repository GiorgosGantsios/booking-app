import React, { useState } from 'react';
import './LoginSignup.css';
import passwordIcon from '../assets/password-svgrepo-com.svg';
import personIcon from '../assets/person-svgrepo-com.svg';

const LoginSignup = ({ onLoginSuccess, onBack }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('http://localhost:8000/users/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          grant_type: 'password',
          username,
          password,
        }).toString(),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.detail || 'Login failed');
      }

      if (onLoginSuccess) {
        onLoginSuccess(data.access_token);
      }
    } catch (err) {
      setError(err.message || 'Unable to login');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-signup-container">
      <div className="login-card">
        <div className="header-container">
          <div className="text-container">Login</div>
          <div className="underline"></div>
        </div>

        <form className="input-container" onSubmit={handleSubmit}>
          <div className="input-field">
            <img src={personIcon} alt="User Icon" className="input-icon" />
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Username or email"
              required
            />
          </div>

          <div className="input-field">
            <img src={passwordIcon} alt="Password Icon" className="input-icon" />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              required
            />
          </div>

          {error && <div className="login-error">{error}</div>}

          <button type="submit" className="login-button" disabled={loading}>
            {loading ? 'Logging in…' : 'Login'}
          </button>
        </form>

        <div className="login-footer">
          <button type="button" className="back-button" onClick={onBack}>
            ← Back
          </button>
        </div>
      </div>
    </div>
  );
};

export default LoginSignup;
