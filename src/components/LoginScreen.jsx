import React, { useState } from 'react';
import { Shield, User, Lock, Phone, ArrowRight, Sun, Moon, Smartphone, ShieldCheck, Eye, EyeOff } from 'lucide-react';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../firebase';
import {
  identifierToAuthEmail,
  validatePinOrPassword,
  mapFirebaseAuthError,
  MIN_PIN_LENGTH
} from '../utils/authHelpers';
import { usePWAInstall } from '../utils/usePWAInstall';
import PWAInstallModal from './PWAInstallModal';

export default function LoginScreen({ externalError = '', onClearExternalError, theme, onToggleTheme }) {
  const { isStandalone, showIOSModal, setShowIOSModal, triggerInstall } = usePWAInstall();
  const [roleTab, setRoleTab] = useState('driver'); // 'driver' | 'dispatcher'

  // DRIVER FORM (Phone + 6-digit PIN/Password)
  const [driverPhone, setDriverPhone] = useState('');
  const [driverPin, setDriverPin] = useState('');

  // DISPATCHER FORM (Phone or Admin Email + 6-digit PIN/Password)
  const [dispatcherIdentifier, setDispatcherIdentifier] = useState('');
  const [dispatcherPin, setDispatcherPin] = useState('');

  const [showDriverPin, setShowDriverPin] = useState(false);
  const [showDispatcherPin, setShowDispatcherPin] = useState(false);

  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const displayedError = error || externalError;

  const resetErrors = () => {
    setError('');
    if (onClearExternalError) onClearExternalError();
  };

  const handleDriverLogin = async (e) => {
    e?.preventDefault();
    resetErrors();

    const pinCheck = validatePinOrPassword(driverPin);
    if (!pinCheck.valid) {
      setError(pinCheck.error);
      return;
    }

    setIsSubmitting(true);
    try {
      const authEmail = identifierToAuthEmail(driverPhone, 'driver');
      await signInWithEmailAndPassword(auth, authEmail, driverPin.trim());
      // App.jsx onAuthStateChanged handles role resolution & redirect
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDispatcherLogin = async (e) => {
    e?.preventDefault();
    resetErrors();

    const pinCheck = validatePinOrPassword(dispatcherPin);
    if (!pinCheck.valid) {
      setError(pinCheck.error);
      return;
    }

    setIsSubmitting(true);
    try {
      const authEmail = identifierToAuthEmail(dispatcherIdentifier, 'dispatcher');
      await signInWithEmailAndPassword(auth, authEmail, dispatcherPin.trim());
      // App.jsx onAuthStateChanged verifies custom claims / bootstrap email / dispatchers ACL
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center p-4 selection:bg-indigo-500 selection:text-white font-sans text-slate-100 relative">

      {/* THEME TOGGLE (FLOATING TOP-RIGHT) */}
      <div className="absolute top-4 right-4">
        <button
          type="button"
          onClick={onToggleTheme}
          className="p-2.5 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-200 transition shadow-lg flex items-center gap-2 text-xs font-semibold"
          title={theme === 'light' ? 'Beralih ke Mode Gelap' : 'Beralih ke Mode Terang'}
        >
          {theme === 'light' ? (
            <>
              <Moon className="w-4 h-4 text-indigo-500" />
              <span className="hidden sm:inline">Mode Gelap</span>
            </>
          ) : (
            <>
              <Sun className="w-4 h-4 text-amber-400" />
              <span className="hidden sm:inline">Mode Terang</span>
            </>
          )}
        </button>
      </div>

      <div className="w-full max-w-md sm:max-w-lg bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6 transition-all duration-300">

        {/* LOGO & TITLE */}
        <div className="text-center space-y-2.5">
          <div className="flex justify-center items-center py-1">
            <img
              src="/aura-logo.png"
              alt="PT Aura Indonesia Tour"
              className="h-16 sm:h-20 w-auto object-contain drop-shadow-md hover:scale-105 transition-transform duration-200"
            />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white">TransPort Hub</h1>
            <p className="text-xs text-slate-400 mt-0.5">Sistem Dispatch Armada & Driver Antar-Jemput Bandara</p>
          </div>
        </div>

        {/* ROLE TABS */}
        <div className="grid grid-cols-2 bg-slate-950 p-1.5 rounded-2xl border border-slate-800 text-xs font-bold">
          <button
            type="button"
            onClick={() => { setRoleTab('driver'); resetErrors(); }}
            className={`py-2.5 rounded-xl transition flex items-center justify-center gap-2 ${
              roleTab === 'driver'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <User className="w-4 h-4" />
            <span>Portal Driver</span>
          </button>

          <button
            type="button"
            onClick={() => { setRoleTab('dispatcher'); resetErrors(); }}
            className={`py-2.5 rounded-xl transition flex items-center justify-center gap-2 ${
              roleTab === 'dispatcher'
                ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Shield className="w-4 h-4" />
            <span>Pusat Dispatcher</span>
          </button>
        </div>

        {displayedError && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs text-center font-medium">
            {displayedError}
          </div>
        )}

        {/* DRIVER SIGN IN FORM */}
        {roleTab === 'driver' && (
          <form onSubmit={handleDriverLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">No. Handphone Driver</label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="tel"
                  autoComplete="username"
                  placeholder="Contoh: 081234567890"
                  value={driverPhone}
                  onChange={(e) => setDriverPhone(e.target.value)}
                  required
                  disabled={isSubmitting}
                  className="w-full bg-slate-950 border border-slate-700/80 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition disabled:opacity-60"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">PIN 6-Digit / Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type={showDriverPin ? 'text' : 'password'}
                  autoComplete="off"
                  minLength={MIN_PIN_LENGTH}
                  maxLength={64}
                  placeholder="••••••"
                  value={driverPin}
                  onChange={(e) => setDriverPin(e.target.value)}
                  required
                  disabled={isSubmitting}
                  className="w-full bg-slate-950 border border-slate-700/80 rounded-xl pl-10 pr-10 py-2.5 text-sm text-white tracking-widest placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowDriverPin((v) => !v)}
                  className="absolute right-3 top-3 text-slate-400 hover:text-slate-200 transition"
                  aria-label={showDriverPin ? 'Sembunyikan PIN' : 'Tampilkan PIN'}
                >
                  {showDriverPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-[10px] text-slate-500 mt-1">
                Gunakan nomor HP & PIN 6-digit yang didaftarkan oleh Dispatcher.
              </p>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 active:scale-98 text-white font-bold text-sm rounded-xl shadow-lg shadow-indigo-600/30 flex items-center justify-center gap-2 transition disabled:opacity-50"
            >
              <span>{isSubmitting ? 'Memverifikasi Akun...' : 'Masuk Aplikasi Driver'}</span>
              {!isSubmitting && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>
        )}

        {/* DISPATCHER SIGN IN FORM */}
        {roleTab === 'dispatcher' && (
          <form onSubmit={handleDispatcherLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                No. Handphone / Email Dispatcher
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  autoComplete="username"
                  placeholder="No. HP (0812...) atau Email Admin"
                  value={dispatcherIdentifier}
                  onChange={(e) => setDispatcherIdentifier(e.target.value)}
                  required
                  disabled={isSubmitting}
                  className="w-full bg-slate-950 border border-slate-700/80 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition disabled:opacity-60"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                PIN 6-Digit / Password Dispatcher
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type={showDispatcherPin ? 'text' : 'password'}
                  autoComplete="current-password"
                  minLength={MIN_PIN_LENGTH}
                  maxLength={64}
                  placeholder="••••••"
                  value={dispatcherPin}
                  onChange={(e) => setDispatcherPin(e.target.value)}
                  required
                  disabled={isSubmitting}
                  className="w-full bg-slate-950 border border-slate-700/80 rounded-xl pl-10 pr-10 py-2.5 text-sm text-white tracking-widest placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowDispatcherPin((v) => !v)}
                  className="absolute right-3 top-3 text-slate-400 hover:text-slate-200 transition"
                  aria-label={showDispatcherPin ? 'Sembunyikan Password' : 'Tampilkan Password'}
                >
                  {showDispatcherPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-[10px] text-slate-500 mt-1">
                Dilindungi autentikasi server Firebase dengan verifikasi peran Dispatcher.
              </p>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 active:scale-98 text-white font-bold text-sm rounded-xl shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-2 transition disabled:opacity-50"
            >
              <span>{isSubmitting ? 'Memverifikasi Dispatcher...' : 'Buka Dashboard Dispatcher'}</span>
              {!isSubmitting && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>
        )}

        {/* SECURITY BADGE */}
        <div className="flex items-center justify-center gap-1.5 text-[10px] text-slate-500 pt-1">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
          <span>Autentikasi Terenkripsi Firebase Auth • Akses Berbasis Peran</span>
        </div>

        {/* PWA INSTALL TRIGGER ON LOGIN */}
        {!isStandalone && (
          <div className="pt-3 border-t border-slate-800/80 text-center">
            <button
              type="button"
              onClick={triggerInstall}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-slate-800/90 hover:bg-slate-750 text-emerald-400 border border-emerald-500/30 text-xs font-semibold transition active:scale-95 shadow-sm"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Pasang Aplikasi di HP (PWA)</span>
            </button>
          </div>
        )}

      </div>

      {/* PWA INSTALL GUIDE MODAL (FOR IOS SAFARI) */}
      <PWAInstallModal
        isOpen={showIOSModal}
        onClose={() => setShowIOSModal(false)}
      />

    </div>
  );
}
