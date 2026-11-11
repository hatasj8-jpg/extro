import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { Eye, EyeOff, Lock, Phone, KeyRound, Ticket, ArrowLeft, ShieldCheck } from 'lucide-react';
import Swal from 'sweetalert2';
import { sounds } from '../utils/audio';

export const AuthScreen = () => {
  const { setUser, registerUser, loginUser } = useApp();
  const [isRegisterMode, setIsRegisterMode] = useState(true);

  // Form fields
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [paymentPassword, setPaymentPassword] = useState('');
  const [invitationCode, setInvitationCode] = useState('');

  // Password visibility states
  const [showPass, setShowPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [showPaymentPass, setShowPaymentPass] = useState(false);
  const [loading, setLoading] = useState(false);

  // Extract referral code from URL query parameter e.g. ?r=87331485
  useEffect(() => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const refFromUrl = urlParams.get('r') || urlParams.get('ref') || urlParams.get('invite');
      if (refFromUrl) {
        setInvitationCode(refFromUrl);
      }
    } catch (e) {
      // ignore
    }
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    sounds.playClick();

    if (!phone || phone.trim().length < 10) {
      Swal.fire({
        icon: 'error',
        title: 'Invalid Phone Number',
        text: 'Please enter a valid 10-digit phone number',
        background: '#0d1527',
        color: '#fff',
        confirmButtonColor: '#00df82',
      });
      return;
    }

    if (!password || password.length < 6) {
      Swal.fire({
        icon: 'error',
        title: 'Weak Password',
        text: 'Password must be at least 6 characters long',
        background: '#0d1527',
        color: '#fff',
        confirmButtonColor: '#00df82',
      });
      return;
    }

    setLoading(true);

    if (isRegisterMode) {
      if (password !== confirmPassword) {
        setLoading(false);
        Swal.fire({
          icon: 'error',
          title: 'Password Mismatch',
          text: 'The password and confirm password do not match',
          background: '#0d1527',
          color: '#fff',
          confirmButtonColor: '#00df82',
        });
        return;
      }

      const regData = {
        phone: phone.trim(),
        password,
        paymentPassword: paymentPassword || password,
        invitationCode: invitationCode.trim(),
      };

      const res = await registerUser(regData);
      setLoading(false);

      if (res.success) {
        sounds.playSuccess();
        Swal.fire({
          icon: 'success',
          title: 'Registration Successful!',
          text: 'Welcome to ARV Financial Trading & Quantify Platform.',
          background: '#0d1527',
          color: '#fff',
          confirmButtonColor: '#00df82',
          timer: 2000,
          showConfirmButton: false,
        });
      } else {
        const isDuplicate = (res.error || '').toLowerCase().includes('already registered');
        Swal.fire({
          icon: 'error',
          title: isDuplicate ? 'Number Already Registered' : 'Registration Failed',
          text: isDuplicate ? 'This phone number is already registered. Please login with your password.' : (res.error || 'Please try again later'),
          background: '#0d1527',
          color: '#fff',
          confirmButtonColor: '#00df82',
          confirmButtonText: isDuplicate ? 'Go to Login' : 'OK',
        }).then((result) => {
          if (isDuplicate) {
            setIsRegisterMode(false);
          }
        });
      }
    } else {
      // Login mode
      const res = await loginUser(phone.trim(), password);
      setLoading(false);

      if (res.success) {
        sounds.playSuccess();
        Swal.fire({
          icon: 'success',
          title: 'Welcome Back!',
          text: 'Logged in successfully.',
          background: '#0d1527',
          color: '#fff',
          timer: 1500,
          showConfirmButton: false,
        });
      } else {
        Swal.fire({
          icon: 'error',
          title: 'Login Failed',
          text: res.error || 'Please check your phone number and password',
          background: '#0d1527',
          color: '#fff',
        });
      }
    }
  };

  return (
    <div
      className="min-vh-100 w-100 d-flex flex-column justify-content-between p-4"
      style={{
        backgroundColor: '#070c18',
        backgroundImage: 'radial-gradient(circle at top right, rgba(0, 150, 255, 0.08), transparent 40%), radial-gradient(circle at bottom left, rgba(0, 223, 130, 0.05), transparent 40%)',
        color: '#fff',
      }}
    >
      {/* Top Header */}
      <div>
        <div className="d-flex align-items-center justify-content-between pt-2 pb-4">
          <div style={{ width: '24px' }}></div>
          <div className="text-center">
            <h2 className="fs-5 fw-bold m-0 text-white tracking-wide">
              {isRegisterMode ? 'Register' : 'Login'}
            </h2>
          </div>
          <div style={{ width: '24px' }}></div>
        </div>

        {/* Brand Logo */}
        <div
          className="d-flex flex-column align-items-center justify-content-center text-center my-3 w-100"
          style={{ textAlign: 'center' }}
        >
          <div className="d-flex justify-content-center align-items-center w-100 mb-1">
            <img
              src="/arv-logo.jpg"
              alt="ARV Logo"
              onClick={() => {
                const count = (window._logoAuthClicks || 0) + 1;
                window._logoAuthClicks = count;
                if (count >= 3) {
                  window._logoAuthClicks = 0;
                  window.location.hash = '#sir';
                }
              }}
              className="d-block mx-auto rounded-3 shadow-sm"
              style={{
                height: '60px',
                maxWidth: '180px',
                objectFit: 'contain',
                display: 'block',
                margin: '0 auto',
                filter: 'drop-shadow(0 4px 12px rgba(0, 150, 255, 0.25))',
                cursor: 'pointer',
              }}
              title="ARV Enterprise"
            />
          </div>
          <p
            className="text-muted mt-2 text-center w-100 mb-0"
            style={{ fontSize: '12px', textAlign: 'center' }}
          >
            {isRegisterMode
              ? 'Create your account to start AI Quantify & Option Trading'
              : 'Sign in to access your ARV account and trade vault'}
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          {/* Phone Number Input */}
          <div>
            <div
              className="d-flex align-items-center rounded-3 px-3 py-1"
              style={{
                backgroundColor: '#101726',
                border: '1px solid rgba(255, 255, 255, 0.1)',
              }}
            >
              <div className="d-flex align-items-center gap-1 pe-2 border-end border-secondary">
                <span className="fw-bold text-white fs-6">+91</span>
                <i className="fa-solid fa-chevron-down text-muted" style={{ fontSize: '10px' }}></i>
              </div>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                placeholder="Please enter your phone number"
                className="form-control bg-transparent border-0 text-white shadow-none ps-3"
                style={{ fontSize: '14px', height: '44px' }}
                required
              />
            </div>
          </div>

          {/* Password Input */}
          <div>
            <div
              className="d-flex align-items-center rounded-3 px-3 py-1"
              style={{
                backgroundColor: '#101726',
                border: '1px solid rgba(255, 255, 255, 0.1)',
              }}
            >
              <Lock size={18} className="text-muted flex-shrink-0" />
              <input
                type={showPass ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Please enter your password"
                className="form-control bg-transparent border-0 text-white shadow-none px-3"
                style={{ fontSize: '14px', height: '44px' }}
                required
              />
              <button
                type="button"
                onClick={() => setShowPass(!showPass)}
                className="btn btn-link p-0 text-muted shadow-none"
              >
                {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          {isRegisterMode && (
            <>
              {/* Confirm Password Input */}
              <div>
                <div
                  className="d-flex align-items-center rounded-3 px-3 py-1"
                  style={{
                    backgroundColor: '#101726',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                  }}
                >
                  <Lock size={18} className="text-muted flex-shrink-0" />
                  <input
                    type={showConfirmPass ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Please confirm your password"
                    className="form-control bg-transparent border-0 text-white shadow-none px-3"
                    style={{ fontSize: '14px', height: '44px' }}
                    required={isRegisterMode}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPass(!showConfirmPass)}
                    className="btn btn-link p-0 text-muted shadow-none"
                  >
                    {showConfirmPass ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {/* Payment Password Input */}
              <div>
                <div
                  className="d-flex align-items-center rounded-3 px-3 py-1"
                  style={{
                    backgroundColor: '#101726',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                  }}
                >
                  <KeyRound size={18} className="text-muted flex-shrink-0" />
                  <input
                    type={showPaymentPass ? 'text' : 'password'}
                    value={paymentPassword}
                    onChange={(e) => setPaymentPassword(e.target.value)}
                    placeholder="Payment password (for withdrawals)"
                    className="form-control bg-transparent border-0 text-white shadow-none px-3"
                    style={{ fontSize: '14px', height: '44px' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPaymentPass(!showPaymentPass)}
                    className="btn btn-link p-0 text-muted shadow-none"
                  >
                    {showPaymentPass ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {/* Invitation Code Input */}
              <div>
                <div
                  className="d-flex align-items-center rounded-3 px-3 py-1"
                  style={{
                    backgroundColor: '#101726',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                  }}
                >
                  <Ticket size={18} className="text-muted flex-shrink-0" />
                  <input
                    type="text"
                    value={invitationCode}
                    onChange={(e) => setInvitationCode(e.target.value)}
                    placeholder="Please enter the invitation code"
                    className="form-control bg-transparent border-0 text-white shadow-none px-3"
                    style={{ fontSize: '14px', height: '44px' }}
                  />
                </div>
              </div>
            </>
          )}

          {/* Submit Button */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={loading}
              className="btn w-100 py-3 rounded-3 fw-bold text-black text-uppercase tracking-wider shadow-lg"
              style={{
                background: 'linear-gradient(90deg, #00df82 0%, #00b4d8 100%)',
                fontSize: '15px',
                border: 'none',
              }}
            >
              {loading ? (
                <span>Processing...</span>
              ) : isRegisterMode ? (
                'Register'
              ) : (
                'Login'
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Switch Mode Footer */}
      <div className="text-center py-3">
        <button
          type="button"
          onClick={() => {
            sounds.playClick();
            setIsRegisterMode(!isRegisterMode);
          }}
          className="btn btn-link text-decoration-none shadow-none"
          style={{ color: '#00b4d8', fontSize: '13px' }}
        >
          {isRegisterMode ? (
            <span>Already registered? <strong className="text-white">Login</strong></span>
          ) : (
            <span>Don't have an account? <strong className="text-white">Register</strong></span>
          )}
        </button>

        {/* Discreet stealth link for Admin */}
        <div className="mt-4 pt-3 text-center opacity-25">
          <a
            href="#sir"
            className="text-decoration-none text-muted"
            style={{ fontSize: '10px', letterSpacing: '1px' }}
          >
            ARV ENTERPRISE CONSOLE
          </a>
        </div>
      </div>
    </div>
  );
};
