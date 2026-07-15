import React, { useState } from 'react';
import './LoginSignup.css';
import passwordIcon from '../assets/password-svgrepo-com.svg';
import personIcon from '../assets/person-svgrepo-com.svg';
import emailIcon from '../assets/email-svgrepo-com.svg';

const LoginSignup = ({ onLoginSuccess, onBack }) => {
  const [mode, setMode] = useState('login');

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isCustomer, setIsCustomer] = useState(true); // Add this state

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const clearForm = () => {
    setUsername('');
    setEmail('');
    setPassword('');
    setIsCustomer(true); // Reset to default
    setError(null);
  };

  const switchMode = (newMode) => {
    setMode(newMode);
    clearForm();
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    setLoading(true);
    setError(null);

    try {
      let response;
      let data;

      if (mode === 'login') {
        response = await fetch('http://localhost:8000/users/login', {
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

        data = await response.json();

        if (!response.ok) {
          throw new Error(data.detail || 'Login failed');
        }

        if (onLoginSuccess) {
          onLoginSuccess(data.access_token);
        }
      } else {
        // SIGNUP - Now includes all required fields
        const requestBody = {
          username: username,
          email: email || null, // Send null if email is empty
          password: password,
          is_customer: isCustomer // Add the required field
        };
        
        console.log('Sending signup request:', requestBody);
        
        response = await fetch('http://localhost:8000/users/register', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(requestBody),
        });

        const responseText = await response.text();
        console.log('Response:', responseText);
        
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
            errorMessage = data.detail.map(err => err.msg).join(', ');
          } else if (typeof data === 'string') {
            errorMessage = data;
          }
          
          throw new Error(errorMessage);
        }

        alert('Account created successfully!');
        switchMode('login');
      }
    } catch (err) {
      console.error('Error:', err);
      setError(err.message || 'Request failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-signup-container">
      <div className="login-card">
        <div className="header-container">
          <div className="auth-tabs">
            <button
              type="button"
              className={`auth-tab ${mode === 'login' ? 'active' : ''}`}
              onClick={() => switchMode('login')}
            >
              Login
            </button>

            <button
              type="button"
              className={`auth-tab ${mode === 'signup' ? 'active' : ''}`}
              onClick={() => switchMode('signup')}
            >
              Signup
            </button>
          </div>

          <div className="underline"></div>
        </div>

        <form className="input-container" onSubmit={handleSubmit}>
          <div className="input-field">
            <img
              src={personIcon}
              alt="User Icon"
              className="input-icon"
            />
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Username"
              required
            />
          </div>

          {mode === 'signup' && (
            <>
              <div className="input-field">
                <img
                  src={emailIcon}
                  alt="Email Icon"
                  className="input-icon"
                />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email (optional)"
                />
              </div>

              {/* Add user type selection */}
              <div className="user-type-field">
                <label className="user-type-label">
                  <input
                    type="radio"
                    value="customer"
                    checked={isCustomer === true}
                    onChange={() => setIsCustomer(true)}
                  />
                  Customer
                </label>
                <label className="user-type-label">
                  <input
                    type="radio"
                    value="business owner"
                    checked={isCustomer === false}
                    onChange={() => setIsCustomer(false)}
                  />
                  Business Owner
                </label>
              </div>
            </>
          )}

          <div className="input-field">
            <img
              src={passwordIcon}
              alt="Password Icon"
              className="input-icon"
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              required
            />
          </div>

          {error && <div className="login-error">{error}</div>}

          <button
            type="submit"
            className="login-button"
            disabled={loading}
          >
            {loading
              ? mode === 'login'
                ? 'Logging in...'
                : 'Creating account...'
              : mode === 'login'
              ? 'Login'
              : 'Signup'}
          </button>
        </form>

        <div className="login-footer">
          <button
            type="button"
            className="back-button"
            onClick={onBack}
          >
            ← Back
          </button>
        </div>
      </div>
    </div>
  );
};

export default LoginSignup;