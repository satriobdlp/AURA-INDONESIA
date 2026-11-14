import React, { useState, useEffect } from 'react';
import { collection, onSnapshot, query, setDoc, doc } from 'firebase/firestore';
import { db } from './firebase';
import LoginScreen from './components/LoginScreen';
import DriverApp from './components/DriverApp';
import DispatcherDashboard from './components/DispatcherDashboard';
import { DRIVER_ROSTER as INITIAL_DRIVERS, DISPATCHER_CREDENTIALS } from './data/drivers';

// INITIAL SAMPLE SEED DATA
const INITIAL_JOBS = [
  {
    id: 'JOB-981',
    passengerName: 'Bpk. Hendra & Keluarga',
    phone: '+62 812-3456-7890',
    pickupLocation: 'Bandara Juanda - Terminal 1 Kedatangan',
    dropoffLocation: 'Hotel Vasa Surabaya, HR Muhammad',
    time: '14:30 WIB',
    flightNumber: 'JT-690',
    flightStatus: 'Mendarat (Gate A3)',
    vehicleType: 'Avanza / Calya (4-Seater)',
    passengersCount: 3,
    luggageCount: 2,
    payout: 250000,
    distance: '19 km',
    estDuration: '35 mnt',
    category: 'Juanda SUB',
    status: 'available',
    notes: 'Tamu meminta penjemputan dengan papan nama "Aura Tour - Hendra".',
    createdAt: Date.now()
  },
  {
    id: 'JOB-982',
    passengerName: 'Rombongan Sarah Jenkins',
    phone: '+62 811-9876-5432',
    pickupLocation: 'Bandara Ngurah Rai (DPS) - Kedatangan Internasional',
    dropoffLocation: 'Ayana Resort, Jimbaran Bali',
    time: '16:00 WITA',
    flightNumber: 'GA-418',
    flightStatus: 'Tepat Waktu (ETA 15:45)',
    vehicleType: 'HiAce Minibus (12-Seater)',
    passengersCount: 10,
    luggageCount: 8,
    payout: 750000,
    distance: '14 km',
    estDuration: '25 mnt',
    category: 'Ngurah Rai DPS',
    status: 'available',
    notes: 'Rombongan VIP 10 pax dengan papan selancar & koper. Siapkan armada HiAce 12-kursi.',
    createdAt: Date.now() - 3600000
  },
  {
    id: 'JOB-983',
    passengerName: 'Bpk. Rudi Hartono (Bisnis)',
    phone: '+62 813-7766-5544',
    pickupLocation: 'Bandara Juanda - Terminal 2 Kedatangan',
    dropoffLocation: 'Hotel JW Marriott Surabaya',
    time: '17:15 WIB',
    flightNumber: 'GA-312',
    flightStatus: 'Terjadwal',
    vehicleType: 'Avanza / Calya (4-Seater)',
    passengersCount: 2,
    luggageCount: 2,
    payout: 280000,
    distance: '22 km',
    estDuration: '40 mnt',
    category: 'Juanda SUB',
    status: 'available',
    notes: 'Penjemputan eksekutif. Siapkan papan nama di pintu keluar kedatangan.',
    createdAt: Date.now() - 7200000
  }
];

export default function App() {
  const [auth, setAuth] = useState(() => {
    try {
      const saved = localStorage.getItem('aura_auth_session');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [jobs, setJobs] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // THEME MANAGEMENT (Dark / Light)
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('aura_theme') || 'dark';
    } catch {
      return 'dark';
    }
  });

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
    setTheme(prev => prev === 'light' ? 'dark' : 'light');
  };

  // 1. REALTIME FIRESTORE LISTENER FOR BOOKINGS
  useEffect(() => {
    const q = query(collection(db, "bookings"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      if (snapshot.empty) {
        INITIAL_JOBS.forEach(async (job) => {
          await setDoc(doc(db, "bookings", job.id), job);
        });
      } else {
        const fetched = snapshot.docs.map(d => ({ ...d.data(), id: d.id }));
        fetched.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setJobs(fetched);
      }
      setLoading(false);
    }, (err) => {
      console.error("Firestore bookings sync error:", err);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // 2. REALTIME FIRESTORE LISTENER FOR DRIVERS FLEET
  useEffect(() => {
    const qDrivers = query(collection(db, "drivers"));
    const unsubscribeDrivers = onSnapshot(qDrivers, (snapshot) => {
      if (snapshot.empty) {
        // Seed default drivers into Firestore if collection is empty
        INITIAL_DRIVERS.forEach(async (drv) => {
          await setDoc(doc(db, "drivers", drv.id), {
            ...drv,
            isActive: true,
            createdAt: Date.now()
          });
        });
      } else {
        const fetchedDrivers = snapshot.docs.map(d => ({ ...d.data(), id: d.id }));
        // Sort by name
        fetchedDrivers.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        setDrivers(fetchedDrivers);
      }
    }, (err) => {
      console.error("Firestore drivers sync error:", err);
      // Fallback to static roster if permissions/network issue
      setDrivers(INITIAL_DRIVERS);
    });

    return () => unsubscribeDrivers();
  }, []);

  const handleLogin = (sessionData) => {
    setAuth(sessionData);
    localStorage.setItem('aura_auth_session', JSON.stringify(sessionData));
  };

  const handleLogout = () => {
    setAuth(null);
    localStorage.removeItem('aura_auth_session');
  };

  const handleUpdateUser = (updatedFields) => {
    setAuth(prev => {
      if (!prev) return null;
      const updated = {
        ...prev,
        user: { ...prev.user, ...updatedFields }
      };
      try {
        localStorage.setItem('aura_auth_session', JSON.stringify(updated));
      } catch (e) {
        console.error(e);
      }
      return updated;
    });
  };

  // 1. NOT LOGGED IN
  if (!auth) {
    return (
      <LoginScreen 
        onLogin={handleLogin} 
        drivers={drivers} 
        theme={theme}
        onToggleTheme={toggleTheme}
      />
    );
  }

  // 2. DISPATCHER DASHBOARD
  if (auth.role === 'dispatcher') {
    return (
      <DispatcherDashboard 
        jobs={jobs} 
        drivers={drivers}
        auth={auth} 
        onLogout={handleLogout} 
        theme={theme}
        onToggleTheme={toggleTheme}
      />
    );
  }

  // 3. DRIVER PORTAL
  return (
    <DriverApp 
      jobs={jobs} 
      auth={auth} 
      onLogout={handleLogout} 
      onUpdateUser={handleUpdateUser}
      theme={theme}
      onToggleTheme={toggleTheme}
    />
  );
}
