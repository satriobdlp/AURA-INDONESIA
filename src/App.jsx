import React, { useState, useEffect } from 'react';
import { collection, onSnapshot, query, setDoc, doc } from 'firebase/firestore';
import { db } from './firebase';
import LoginScreen from './components/LoginScreen';
import DriverApp from './components/DriverApp';
import DispatcherDashboard from './components/DispatcherDashboard';
import { DRIVER_ROSTER, DISPATCHER_CREDENTIALS } from './data/drivers';

// INITIAL SAMPLE SEED DATA
const INITIAL_JOBS = [
  {
    id: 'JOB-981',
    passengerName: 'Hendra & Family',
    phone: '+62 812-3456-7890',
    pickupLocation: 'Juanda Airport - Terminal 1 Arrival',
    dropoffLocation: 'Vasa Hotel Surabaya, HR Muhammad',
    time: '14:30 WIB',
    flightNumber: 'JT-690',
    flightStatus: 'Landed (Gate A3)',
    vehicleType: 'Innova Reborn (7-Seater)',
    passengersCount: 4,
    luggageCount: 4,
    payout: 350000,
    distance: '19 km',
    estDuration: '35 mins',
    category: 'Juanda SUB',
    status: 'available',
    notes: 'Guest requested driver with nameboard "Aura Tour - Hendra".',
    createdAt: Date.now()
  },
  {
    id: 'JOB-982',
    passengerName: 'Sarah Jenkins',
    phone: '+62 811-9876-5432',
    pickupLocation: 'Ngurah Rai Intl Airport (DPS) - Intl Arrivals',
    dropoffLocation: 'Ayana Resort, Jimbaran Bali',
    time: '16:00 WITA',
    flightNumber: 'GA-418',
    flightStatus: 'On Time (ETA 15:45)',
    vehicleType: 'HiAce Executive (11-Seater)',
    passengersCount: 6,
    luggageCount: 6,
    payout: 500000,
    distance: '14 km',
    estDuration: '25 mins',
    category: 'Ngurah Rai DPS',
    status: 'available',
    notes: 'VIP guest. Prepare cold mineral water bottles.',
    createdAt: Date.now() - 3600000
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
  const [loading, setLoading] = useState(true);

  // REALTIME FIRESTORE LISTENER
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
      console.error("Firestore sync error:", err);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleLogin = (sessionData) => {
    setAuth(sessionData);
    localStorage.setItem('aura_auth_session', JSON.stringify(sessionData));
  };

  const handleLogout = () => {
    setAuth(null);
    localStorage.removeItem('aura_auth_session');
  };

  const switchToDriver = () => {
    const driverSession = { role: 'driver', user: DRIVER_ROSTER[0] };
    setAuth(driverSession);
    localStorage.setItem('aura_auth_session', JSON.stringify(driverSession));
  };

  const switchToDispatcher = () => {
    const dispatcherSession = { role: 'dispatcher', user: { name: DISPATCHER_CREDENTIALS.name, email: DISPATCHER_CREDENTIALS.email } };
    setAuth(dispatcherSession);
    localStorage.setItem('aura_auth_session', JSON.stringify(dispatcherSession));
  };

  // 1. NOT LOGGED IN
  if (!auth) {
    return <LoginScreen onLogin={handleLogin} />;
  }

  // 2. DISPATCHER DASHBOARD
  if (auth.role === 'dispatcher') {
    return (
      <DispatcherDashboard 
        jobs={jobs} 
        auth={auth} 
        onLogout={handleLogout} 
        onSwitchToDriver={switchToDriver} 
      />
    );
  }

  // 3. DRIVER PORTAL
  return (
    <DriverApp 
      jobs={jobs} 
      auth={auth} 
      onLogout={handleLogout} 
      onSwitchToDispatcher={switchToDispatcher} 
    />
  );
}
