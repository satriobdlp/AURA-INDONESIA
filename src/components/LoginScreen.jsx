import React, { useState } from 'react';
import { Car, Shield, User, Lock, Phone, ArrowRight, Sparkles } from 'lucide-react';
import { DRIVER_ROSTER as FALLBACK_DRIVERS, DISPATCHER_CREDENTIALS } from '../data/drivers';

export default function LoginScreen({ onLogin, drivers = [] }) {
  const [roleTab, setRoleTab] = useState('driver'); // 'driver' | 'dispatcher'
  
  // DRIVER FORM
  const [driverPhone, setDriverPhone] = useState('');
  const [driverPin, setDriverPin] = useState('');
  
  // DISPATCHER FORM
  const [dispatcherPin, setDispatcherPin] = useState('');
  
  const [error, setError] = useState('');

  // Active driver roster (dynamic from Firestore with fallback)
  const activeDrivers = drivers.length > 0 ? drivers : FALLBACK_DRIVERS;

  const handleDriverLogin = (e) => {
    e?.preventDefault();
    setError('');

    const cleanPhone = driverPhone.replace(/\D/g, '');
    const foundDriver = activeDrivers.find(d => {
      const rosterCleanPhone = (d.phone || '').replace(/\D/g, '');
      return (rosterCleanPhone === cleanPhone || d.phone === driverPhone) && d.pin === driverPin;
    });

    if (foundDriver) {
      if (foundDriver.isActive === false) {
        setError(`Driver ${foundDriver.name} saat ini sedang Off Duty / Non-aktif. Hubungi Dispatcher.`);
        return;
      }

      onLogin({
        role: 'driver',
        user: foundDriver
      });
    } else {
      setError('Nomor HP atau PIN salah. Silakan periksa kembali.');
    }
  };

  const handleQuickDriverLogin = (driver) => {
    onLogin({
      role: 'driver',
      user: driver
    });
  };

  const handleDispatcherLogin = (e) => {
    e?.preventDefault();
    setError('');

    if (dispatcherPin === DISPATCHER_CREDENTIALS.pin) {
      onLogin({
        role: 'dispatcher',
        user: { name: DISPATCHER_CREDENTIALS.name, email: DISPATCHER_CREDENTIALS.email }
      });
    } else {
      setError('PIN Dispatcher salah. Default PIN: 8899');
    }
  };

  const handleQuickDispatcherLogin = () => {
    onLogin({
      role: 'dispatcher',
      user: { name: DISPATCHER_CREDENTIALS.name, email: DISPATCHER_CREDENTIALS.email }
    });
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center p-4 selection:bg-indigo-500 selection:text-white font-sans text-slate-100">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
        
        {/* LOGO & TITLE */}
        <div className="text-center space-y-2">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-indigo-600 via-indigo-500 to-blue-500 mx-auto flex items-center justify-center shadow-xl shadow-indigo-600/30">
            <Car className="w-9 h-9 text-white" />
          </div>
          <h1 className="text-2xl font-black tracking-tight text-white">Aura TransPort Hub</h1>
          <p className="text-xs text-slate-400">Airport Fleet Dispatch & Driver Management</p>
        </div>

        {/* ROLE TABS */}
        <div className="grid grid-cols-2 bg-slate-950 p-1.5 rounded-2xl border border-slate-800 text-xs font-bold">
          <button
            type="button"
            onClick={() => { setRoleTab('driver'); setError(''); }}
            className={`py-2.5 rounded-xl transition flex items-center justify-center gap-2 ${
              roleTab === 'driver'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <User className="w-4 h-4" />
            <span>Driver Portal</span>
          </button>

          <button
            type="button"
            onClick={() => { setRoleTab('dispatcher'); setError(''); }}
            className={`py-2.5 rounded-xl transition flex items-center justify-center gap-2 ${
              roleTab === 'dispatcher'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Shield className="w-4 h-4" />
            <span>Dispatcher HQ</span>
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs text-center font-medium">
            {error}
          </div>
        )}

        {/* DRIVER SIGN IN FORM */}
        {roleTab === 'driver' && (
          <div className="space-y-4">
            <form onSubmit={handleDriverLogin} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">No. Handphone Driver</label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="tel"
                    placeholder="Contoh: 081234567890"
                    value={driverPhone}
                    onChange={(e) => setDriverPhone(e.target.value)}
                    required
                    className="w-full bg-slate-950 border border-slate-700/80 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">4-Digit PIN Keamanan</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="password"
                    maxLength={4}
                    placeholder="••••"
                    value={driverPin}
                    onChange={(e) => setDriverPin(e.target.value)}
                    required
                    className="w-full bg-slate-950 border border-slate-700/80 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white tracking-widest placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 active:scale-98 text-white font-bold text-sm rounded-xl shadow-lg shadow-indigo-600/30 flex items-center justify-center gap-2 transition"
              >
                <span>Masuk Aplikasi Driver</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            {/* QUICK ONE-CLICK DEMO TESTERS */}
            <div className="pt-2 border-t border-slate-800 space-y-2">
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>Quick Sign-In (Roster Terdaftar):</span>
              </div>
              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {activeDrivers.filter(d => d.isActive !== false).map(driver => (
                  <button
                    key={driver.id}
                    type="button"
                    onClick={() => handleQuickDriverLogin(driver)}
                    className="w-full text-left p-2.5 rounded-xl bg-slate-800/60 hover:bg-slate-800 border border-slate-700/70 hover:border-indigo-500/50 text-xs flex items-center justify-between transition group"
                  >
                    <div>
                      <div className="font-bold text-white group-hover:text-indigo-300 transition">{driver.name}</div>
                      <div className="text-[10px] text-slate-400">{driver.vehicleType} • {driver.licensePlate}</div>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 bg-indigo-500/20 text-indigo-300 rounded font-semibold border border-indigo-500/30">
                      Login as Driver
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* DISPATCHER SIGN IN FORM */}
        {roleTab === 'dispatcher' && (
          <div className="space-y-4">
            <form onSubmit={handleDispatcherLogin} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Master Dispatcher PIN</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="password"
                    maxLength={4}
                    placeholder="Enter Master PIN (Default: 8899)"
                    value={dispatcherPin}
                    onChange={(e) => setDispatcherPin(e.target.value)}
                    required
                    className="w-full bg-slate-950 border border-slate-700/80 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white tracking-widest placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition"
                  />
                </div>
                <p className="text-[10px] text-slate-500 mt-1">Default PIN untuk demo testing: <span className="font-mono text-indigo-400">8899</span></p>
              </div>

              <button
                type="submit"
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 active:scale-98 text-white font-bold text-sm rounded-xl shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-2 transition"
              >
                <span>Buka Dispatcher Dashboard</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            {/* QUICK ONE-CLICK DISPATCHER */}
            <div className="pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={handleQuickDispatcherLogin}
                className="w-full py-2.5 bg-slate-800 hover:bg-slate-750 border border-slate-700 text-xs font-bold text-slate-200 rounded-xl transition flex items-center justify-center gap-2"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>Quick Sign-In as Dispatcher (1-Tap)</span>
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
