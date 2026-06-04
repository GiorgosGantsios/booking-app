import React from 'react';
import './LoginSignup.css';
import emailIcon from '../assets/email-svgrepo-com.svg';
import passwordIcon from '../assets/password-svgrepo-com.svg';
import personIcon from '../assets/person-svgrepo-com.svg';
import googleIcon from '../assets/google-color-svgrepo-com.svg';
import metaIcon from '../assets/meta-svgrepo-com.svg';
import appleIcon from '../assets/apple-logo-svgrepo-com.svg';

const LoginSignup = () => {
  return (
    <div className="login-signup-container">
      <div className="login-card">
        <div className="header-container">  
          <div className="text-container"> Sign Up </div>
          <div className="underline"></div>
        </div>

        <div className="input-container">
          <div className="input-field">
            <img src={personIcon} alt="Person Icon" className="input-icon" />
            <input type="text" placeholder="Username" />
          </div>
          <div className="input-field">
            <img src={emailIcon} alt="Email Icon" className="input-icon" />
            <input type="email" placeholder="Email" />
          </div>
          <div className="input-field">
            <img src={passwordIcon} alt="Password Icon" className="input-icon" />
            <input type="password" placeholder="Password" />
          </div>
        </div>

        <div className="social-signup-container">
          <div className="social-text">Or sign up with</div>
          <div className="social-buttons">
            <button type="button" className="social-button">
              <img src={googleIcon} alt="Google Icon" className="social-icon" />
              Google
            </button>
            <button type="button" className="social-button">
              <img src={metaIcon} alt="Meta Icon" className="social-icon" />
              Meta
            </button>
            <button type="button" className="social-button">
              <img src={appleIcon} alt="Apple Icon" className="social-icon" />
              Apple
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default LoginSignup;
