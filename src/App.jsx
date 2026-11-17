import React, { useState, useEffect } from 'react';
import {
  collection,
  onSnapshot,
  query,
  where,
  doc,
  getDoc
} from 'firebase/firestore';
import {
  onAuthStateChanged,
  getIdTokenResult,
  signOut
} from 'firebase/auth';
import { db, auth as firebaseAuth } from './firebase';
import { ADMIN_BOOTSTRAP_EMAIL } from './utils/authHelpers';
import LoginScreen from './components/LoginScreen';
import DriverApp from './components/DriverApp';
import DispatcherDashboard from './components/DispatcherDashboard';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("App Crash Error Boundary:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-2xl p-6 text-center space-y-4 shadow-2xl">
            <div className="w-12 h-12 rounded-full bg-rose-500/20 text-rose-400 mx-auto flex items-center justify-center text-xl">
              ⚠️
            </div>
            <h2 className="text-lg font-bold text-white">Terjadi Kendala pada Tampilan</h2>
            <p className="text-xs text-slate-400">
              {this.state.error?.message || "Ada pembaruan sistem yang memerlukan penyegaran halaman."}
            </p>
            <div className="pt-2 flex justify-center gap-3">
              <button
                onClick={async () => {
                  try { await signOut(firebaseAuth); } catch {}
                  window.location.reload();
                }}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl border border-slate-700 transition"
              >
                Keluar & Login Ulang
              </button>
              <button
                onClick={() => window.location.reload()}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-indigo-600/30 transition"
              >
                Muat Ulang Halaman
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  // Server-verified Firebase Auth session (NO localStorage role trust)
  const [authSession, setAuthSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState('');

  const [jobs, setJobs] = useState([]);
  const [drivers, setDrivers] = useState([]);

  // THEME MANAGEMENT (Dark / Light)
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('aura_theme') || 'dark';
    } catch {
      return 'dark';
    }
  });

  useEffect(() => {
    // Clean up legacy insecure localStorage session key if present
    try {
      localStorage.removeItem('aura_auth_session');
    } catch {}
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'light') {
      root.classList.add('light');
      root.classList.remove('dark');
    } else {
      root.classList.add('dark');
      root.classList.remove('light');
    }
    try {
      localStorage.setItem('aura_theme', theme);
    } catch (e) {
      console.error(e);
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  // 1. FIREBASE AUTH STATE LISTENER (SINGLE SOURCE OF TRUTH)
  useEffect(() => {
    let active = true;

    const unsubscribeAuth = onAuthStateChanged(firebaseAuth, async (firebaseUser) => {
      if (!active) return;

      if (!firebaseUser) {
        setAuthSession(null);
        setJobs([]);
        setDrivers([]);
        setAuthLoading(false);
        return;
      }

      setAuthLoading(true);
      setAuthError('');

      try {
        // Resolve role from trusted sources ONLY:
        // (a) Firebase Auth custom claims
        // (b) Verified bootstrap admin email
        // (c) Console/server-managed /dispatchers/{uid} ACL doc
        const tokenResult = await getIdTokenResult(firebaseUser);
        const claims = tokenResult?.claims || {};
        const hasDispatcherClaim =
          claims.admin === true ||
          claims.role === 'admin' ||
          claims.role === 'dispatcher';
        const isBootstrapAdmin =
          Boolean(firebaseUser.email) &&
          firebaseUser.email.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL &&
          firebaseUser.emailVerified === true;

        let dispatcherProfile = null;
        if (!hasDispatcherClaim && !isBootstrapAdmin) {
          try {
            const dispSnap = await getDoc(doc(db, 'dispatchers', firebaseUser.uid));
            if (dispSnap.exists()) {
              dispatcherProfile = dispSnap.data();
            }
          } catch (dispErr) {
            // Not a dispatcher or rules denied -> continue checking driver profile
          }
        }

        if (hasDispatcherClaim || isBootstrapAdmin || dispatcherProfile) {
          if (!active) return;
          setAuthSession({
            role: 'dispatcher',
            user: {
              uid: firebaseUser.uid,
              id: firebaseUser.uid,
              name: dispatcherProfile?.name || firebaseUser.displayName || 'Aura Dispatch HQ',
              email: firebaseUser.email || '',
              phone: dispatcherProfile?.phone || ''
            }
          });
          setAuthLoading(false);
          return;
        }

        // Otherwise resolve driver profile from /drivers/{uid}
        const driverSnap = await getDoc(doc(db, 'drivers', firebaseUser.uid));
        if (!active) return;

        if (!driverSnap.exists()) {
          await signOut(firebaseAuth);
          setAuthSession(null);
          setAuthError('Akun ini belum terdaftar sebagai Driver atau Dispatcher. Silakan hubungi Dispatcher.');
          setAuthLoading(false);
          return;
        }

        const driverData = driverSnap.data();
        if (driverData.isActive === false) {
          await signOut(firebaseAuth);
          setAuthSession(null);
          setAuthError(`Akun driver ${driverData.name || ''} sedang Nonaktif. Silakan hubungi Dispatcher.`);
          setAuthLoading(false);
          return;
        }

        setAuthSession({
          role: 'driver',
          user: {
            ...driverData,
            id: firebaseUser.uid,
            uid: firebaseUser.uid
          }
        });
        setAuthLoading(false);
      } catch (err) {
        console.error("Auth role resolution error:", err);
        if (!active) return;
        await signOut(firebaseAuth);
        setAuthSession(null);
        setAuthError('Gagal memverifikasi hak akses akun. Pastikan aturan Firestore & profil akun sudah aktif.');
        setAuthLoading(false);
      }
    });

    return () => {
      active = false;
      unsubscribeAuth();
    };
  }, []);

  // 2. AUTHENTICATED REALTIME FIRESTORE LISTENERS (SCOPED BY ROLE)
  // Zero Firestore reads happen before authentication (fixes SEC-01 & SEC-06).
  useEffect(() => {
    if (!authSession) {
      setJobs([]);
      setDrivers([]);
      return;
    }

    // DISPATCHER: Full realtime access to bookings & fleet roster
    if (authSession.role === 'dispatcher') {
      const qBookings = query(collection(db, 'bookings'));
      const unsubBookings = onSnapshot(
        qBookings,
        (snapshot) => {
          const fetched = snapshot.docs.map((d) => ({ ...d.data(), id: d.id }));
          fetched.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
          setJobs(fetched);
        },
        (err) => {
          console.error("Firestore bookings sync error:", err);
        }
      );

      const qDrivers = query(collection(db, 'drivers'));
      const unsubDrivers = onSnapshot(
        qDrivers,
        (snapshot) => {
          const fetchedDrivers = snapshot.docs.map((d) => ({ ...d.data(), id: d.id }));
          fetchedDrivers.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
          setDrivers(fetchedDrivers);
        },
        (err) => {
          console.error("Firestore drivers sync error:", err);
        }
      );

      return () => {
        unsubBookings();
        unsubDrivers();
      };
    }

    // DRIVER: Strict rules-compliant scoped queries (available + assignedDriverId == uid)
    // plus live subscription to driver's own profile (auto-signout if deactivated).
    const uid = authSession.user.uid;
    let availableMap = new Map();
    let assignedMap = new Map();

    const syncMergedJobs = () => {
      const merged = new Map([...availableMap, ...assignedMap]);
      const list = Array.from(merged.values());
      list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      setJobs(list);
    };

    const qAvailable = query(collection(db, 'bookings'), where('status', '==', 'available'));
    const unsubAvailable = onSnapshot(
      qAvailable,
      (snapshot) => {
        availableMap = new Map(snapshot.docs.map((d) => [d.id, { ...d.data(), id: d.id }]));
        syncMergedJobs();
      },
      (err) => {
        console.error("Firestore available bookings sync error:", err);
      }
    );

    const qAssigned = query(collection(db, 'bookings'), where('assignedDriverId', '==', uid));
    const unsubAssigned = onSnapshot(
      qAssigned,
      (snapshot) => {
        assignedMap = new Map(snapshot.docs.map((d) => [d.id, { ...d.data(), id: d.id }]));
        syncMergedJobs();
      },
      (err) => {
        console.error("Firestore assigned bookings sync error:", err);
      }
    );

    const unsubSelfDriver = onSnapshot(
      doc(db, 'drivers', uid),
      async (snap) => {
        if (!snap.exists() || snap.data().isActive === false) {
          await signOut(firebaseAuth);
          setAuthError('Status akun Anda dinonaktifkan oleh Dispatcher.');
          return;
        }
        const latest = snap.data();
        setAuthSession((prev) =>
          prev && prev.role === 'driver'
            ? { ...prev, user: { ...latest, id: uid, uid } }
            : prev
        );
      },
      (err) => {
        console.error("Driver profile listener error:", err);
      }
    );

    return () => {
      unsubAvailable();
      unsubAssigned();
      unsubSelfDriver();
    };
  }, [authSession?.role, authSession?.user?.uid]);

  const handleLogout = async () => {
    try {
      await signOut(firebaseAuth);
    } catch (err) {
      console.error("Logout error:", err);
    }
  };

  const handleUpdateUser = (updatedFields) => {
    setAuthSession((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        user: { ...prev.user, ...updatedFields }
      };
    });
  };

  // 0. LOADING AUTH STATE
  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-4 space-y-4">
        <img src="/aura-logo.png" alt="PT Aura Indonesia Tour" className="h-14 w-auto object-contain animate-pulse" />
        <div className="flex items-center gap-2 text-xs text-slate-400 font-medium">
          <span className="w-3 h-3 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin" />
          <span>Memverifikasi sesi keamanan...</span>
        </div>
      </div>
    );
  }

  // 1. NOT LOGGED IN
  if (!authSession) {
    return (
      <ErrorBoundary>
        <LoginScreen
          externalError={authError}
          onClearExternalError={() => setAuthError('')}
          theme={theme}
          onToggleTheme={toggleTheme}
        />
      </ErrorBoundary>
    );
  }

  // 2. DISPATCHER DASHBOARD
  if (authSession.role === 'dispatcher') {
    return (
      <ErrorBoundary>
        <DispatcherDashboard
          jobs={jobs}
          drivers={drivers}
          auth={authSession}
          onLogout={handleLogout}
          theme={theme}
          onToggleTheme={toggleTheme}
        />
      </ErrorBoundary>
    );
  }

  // 3. DRIVER PORTAL
  return (
    <ErrorBoundary>
      <DriverApp
        jobs={jobs}
        auth={authSession}
        onLogout={handleLogout}
        onUpdateUser={handleUpdateUser}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
    </ErrorBoundary>
  );
}
