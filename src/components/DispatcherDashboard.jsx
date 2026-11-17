import React, { useState, useEffect, useRef } from 'react';
import { 
  Car, 
  Plane, 
  MapPin, 
  Plus, 
  Phone, 
  Clock, 
  User, 
  CheckCircle, 
  AlertCircle, 
  Eye, 
  EyeOff,
  LogOut, 
  Search, 
  X, 
  ShieldCheck, 
  TrendingUp, 
  Users, 
  Briefcase,
  UserPlus,
  Edit2,
  Trash2,
  Key,
  Sun,
  Moon,
  AlertTriangle,
  RefreshCw,
  Download,
  Menu,
  Smartphone
} from 'lucide-react';
import { doc, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import { db, getSecondaryAuth } from '../firebase';
import {
  identifierToAuthEmail,
  validatePinOrPassword,
  mapFirebaseAuthError,
  MIN_PIN_LENGTH
} from '../utils/authHelpers';
import { playAlertChime, playNotificationChime, isSoundEnabled, setSoundEnabled } from '../utils/audio';
import { exportBookingsToCSV, exportDriversToCSV } from '../utils/exportCsv';
import { usePWAInstall } from '../utils/usePWAInstall';
import PWAInstallModal from './PWAInstallModal';

export default function DispatcherDashboard({ jobs, drivers = [], auth, onLogout, theme, onToggleTheme }) {
  const { isInstallable, isStandalone, showIOSModal, setShowIOSModal, triggerInstall } = usePWAInstall();
  const [activeMainTab, setActiveMainTab] = useState('bookings'); // 'bookings' | 'drivers'
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  
  // SOUND NOTIFICATIONS
  const [soundOn, setSoundOn] = useState(() => isSoundEnabled());
  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    setSoundEnabled(next);
    if (next) playNotificationChime();
  };

  // BOOKINGS FILTERS & SEARCH
  const [filterStatus, setFilterStatus] = useState('available');
  const [filterCategory, setFilterCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  
  // INSPECT PHOTO MODAL
  const [inspectPhotoJob, setInspectPhotoJob] = useState(null);

  // NEW DISPATCH MODAL
  const [isDispatchModalOpen, setIsDispatchModalOpen] = useState(false);
  const [newJobForm, setNewJobForm] = useState({
    category: 'Juanda SUB',
    passengerName: '',
    passengerPhone: '+62 812-9988-7766',
    flightNumber: '',
    payout: 350000,
    pickupLocation: 'Juanda Airport - Terminal 1 Arrival',
    dropoffLocation: '',
    pickupTime: '15:30 WIB',
    vehicleType: 'Innova Reborn (7-Seater)',
    passengersCount: 4,
    luggageCount: 4,
    notes: 'Meet at arrival gate with passenger nameboard.'
  });

  // DRIVER FLEET MANAGEMENT STATE
  const [isDriverModalOpen, setIsDriverModalOpen] = useState(false);
  const [editingDriver, setEditingDriver] = useState(null);
  const [isSavingDriver, setIsSavingDriver] = useState(false);
  const [showNewDriverPin, setShowNewDriverPin] = useState(true);
  const [driverForm, setDriverForm] = useState({
    name: '',
    phone: '',
    pin: '',
    vehicleType: 'Innova Reborn (7-Seater)',
    licensePlate: '',
    isActive: true
  });

  const formatIDR = (amount) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0
    }).format(amount);
  };

  // CANCELLATION REQUESTS
  const cancellationRequests = jobs.filter(j => j.cancellationRequested);

  // SOUND ALERT: TRIGGER WHEN CANCELLATION REQUEST ARRIVES
  const prevCancellationCount = useRef(null);
  useEffect(() => {
    if (prevCancellationCount.current !== null && cancellationRequests.length > prevCancellationCount.current) {
      playAlertChime();
    }
    prevCancellationCount.current = cancellationRequests.length;
  }, [cancellationRequests.length]);

  // SOUND ALERT: TRIGGER WHEN NEW BOOKING ARRIVES
  const prevJobsCount = useRef(null);
  useEffect(() => {
    if (prevJobsCount.current !== null && jobs.length > prevJobsCount.current) {
      playNotificationChime();
    }
    prevJobsCount.current = jobs.length;
  }, [jobs.length]);

  // FILTERED BOOKINGS
  const filteredJobs = jobs.filter(job => {
    const matchesStatus = 
      filterStatus === 'all' || 
      (filterStatus === 'cancellation_requested' ? job.cancellationRequested : job.status === filterStatus);
    
    const matchesCategory = filterCategory === 'all' || job.category === filterCategory;
    const q = searchQuery.toLowerCase();
    const matchesQuery = 
      (job.passengerName || '').toLowerCase().includes(q) ||
      (job.pickupLocation || '').toLowerCase().includes(q) ||
      (job.dropoffLocation || '').toLowerCase().includes(q) ||
      (job.flightNumber || '').toLowerCase().includes(q) ||
      (job.assignedDriverName || '').toLowerCase().includes(q) ||
      job.id.toLowerCase().includes(q);
    return matchesStatus && matchesCategory && matchesQuery;
  });

  // STATS
  const statsAvailable = jobs.filter(j => j.status === 'available').length;
  const statsActive = jobs.filter(j => ['accepted', 'arrived', 'in_transit'].includes(j.status)).length;
  const statsCheckedIn = jobs.filter(j => j.status === 'arrived').length;
  const statsCompleted = jobs.filter(j => j.status === 'completed').length;
  const totalVolume = jobs.reduce((sum, j) => sum + (j.payout || 0), 0);

  // CANCELLATION ACTIONS
  const handleReopenJob = async (jobId) => {
    try {
      const jobRef = doc(db, "bookings", jobId);
      await updateDoc(jobRef, {
        status: 'available',
        assignedDriverId: null,
        assignedDriverName: null,
        assignedDriverPhone: null,
        assignedVehicle: null,
        claimedAt: null,
        cancellationRequested: false,
        cancellationReason: null,
        cancellationRequestedAt: null,
        cancellationDriverName: null,
        cancellationDriverId: null,
        checkinPhoto: null,
        checkinTime: null,
        reopenedAt: Date.now()
      });
      alert(`Order ${jobId} telah dibatalkan dari driver dan sekarang dibuka kembali untuk semua driver!`);
    } catch (err) {
      alert("Gagal membuka kembali order: " + err.message);
    }
  };

  const handleRejectCancellation = async (jobId) => {
    try {
      const jobRef = doc(db, "bookings", jobId);
      await updateDoc(jobRef, {
        cancellationRequested: false,
        cancellationRejectedAt: Date.now()
      });
      alert(`Pengajuan pembatalan untuk order ${jobId} telah ditolak. Driver tetap ditugaskan.`);
    } catch (err) {
      alert("Gagal menolak pembatalan: " + err.message);
    }
  };

  // CREATE DISPATCH HANDLER
  const handleCreateDispatch = async (e) => {
    e.preventDefault();
    if (!newJobForm.passengerName || !newJobForm.pickupLocation || !newJobForm.dropoffLocation) {
      alert('Mohon isi nama penumpang, lokasi jemput dan tujuan.');
      return;
    }

    const newId = `JOB-${Math.floor(900 + Math.random() * 99)}`;
    const createdJob = {
      id: newId,
      passengerName: newJobForm.passengerName,
      phone: newJobForm.passengerPhone,
      pickupLocation: newJobForm.pickupLocation,
      dropoffLocation: newJobForm.dropoffLocation,
      time: newJobForm.pickupTime,
      flightNumber: newJobForm.flightNumber || 'N/A',
      flightStatus: newJobForm.flightNumber ? 'Pelacakan Aktif' : 'Terjadwal',
      vehicleType: newJobForm.vehicleType,
      passengersCount: Number(newJobForm.passengersCount) || 3,
      luggageCount: Number(newJobForm.luggageCount) || 3,
      payout: Number(newJobForm.payout) || 300000,
      distance: '18 km',
      estDuration: '35 mins',
      category: newJobForm.category,
      status: 'available',
      notes: newJobForm.notes,
      createdAt: Date.now()
    };

    try {
      await setDoc(doc(db, "bookings", newId), createdJob);
      setIsDispatchModalOpen(false);
      setNewJobForm({
        category: 'Juanda SUB',
        passengerName: '',
        passengerPhone: '+62 812-9988-7766',
        flightNumber: '',
        payout: 350000,
        pickupLocation: 'Juanda Airport - Terminal 1 Arrival',
        dropoffLocation: '',
        pickupTime: '15:30 WIB',
        vehicleType: 'Innova Reborn (7-Seater)',
        passengersCount: 4,
        luggageCount: 4,
        notes: 'Meet at arrival gate with passenger nameboard.'
      });
    } catch (err) {
      alert("Error: " + err.message);
    }
  };

  // DRIVER FLEET ACTIONS
  const openAddDriverModal = () => {
    setEditingDriver(null);
    setDriverForm({
      name: '',
      phone: '',
      pin: '',
      vehicleType: 'Innova Reborn (7-Seater)',
      licensePlate: '',
      isActive: true
    });
    setIsDriverModalOpen(true);
  };

  const openEditDriverModal = (driver) => {
    setEditingDriver(driver);
    setDriverForm({
      name: driver.name || '',
      phone: driver.phone || '',
      pin: '',
      vehicleType: driver.vehicleType || 'Innova Reborn (7-Seater)',
      licensePlate: driver.licensePlate || '',
      isActive: driver.isActive !== false
    });
    setIsDriverModalOpen(true);
  };

  const handleSaveDriver = async (e) => {
    e.preventDefault();
    if (!driverForm.name || !driverForm.phone || !driverForm.licensePlate) {
      alert("Mohon lengkapi Nama, No HP, dan Plat Nomor driver.");
      return;
    }

    setIsSavingDriver(true);
    try {
      if (editingDriver) {
        // Update existing driver profile in Firestore (NO plaintext PIN stored)
        const driverRef = doc(db, "drivers", editingDriver.id);
        await updateDoc(driverRef, {
          name: driverForm.name.trim(),
          phone: driverForm.phone.trim(),
          vehicleType: driverForm.vehicleType,
          licensePlate: driverForm.licensePlate.trim().toUpperCase(),
          isActive: driverForm.isActive,
          updatedAt: Date.now()
        });
      } else {
        // Validate 6-digit PIN / password for Firebase Auth account provisioning
        const pinCheck = validatePinOrPassword(driverForm.pin);
        if (!pinCheck.valid) {
          alert(pinCheck.error);
          setIsSavingDriver(false);
          return;
        }

        const authEmail = identifierToAuthEmail(driverForm.phone, 'driver');

        // Provision real Firebase Auth account using secondary app so Dispatcher stays signed in
        const secondaryAuth = getSecondaryAuth();
        const userCred = await createUserWithEmailAndPassword(
          secondaryAuth,
          authEmail,
          driverForm.pin.trim()
        );
        const newDriverUid = userCred.user.uid;
        await signOut(secondaryAuth);

        // Save driver profile under /drivers/{uid} WITHOUT any plaintext PIN
        const now = Date.now();
        await setDoc(doc(db, "drivers", newDriverUid), {
          id: newDriverUid,
          name: driverForm.name.trim(),
          phone: driverForm.phone.trim(),
          authEmail,
          vehicleType: driverForm.vehicleType,
          licensePlate: driverForm.licensePlate.trim().toUpperCase(),
          isActive: driverForm.isActive,
          createdAt: now,
          updatedAt: now
        });
      }

      setIsDriverModalOpen(false);
    } catch (err) {
      alert("Gagal menyimpan data driver: " + mapFirebaseAuthError(err));
    } finally {
      setIsSavingDriver(false);
    }
  };

  const handleToggleDriverStatus = async (driver) => {
    try {
      const nextActive = driver.isActive === false ? true : false;
      const driverRef = doc(db, "drivers", driver.id);
      await updateDoc(driverRef, {
        isActive: nextActive,
        updatedAt: Date.now()
      });
    } catch (err) {
      alert("Gagal update status driver: " + err.message);
    }
  };

  const handleDeleteDriver = async (driver) => {
    if (!window.confirm(`Yakin ingin menghapus driver ${driver.name}?`)) return;
    try {
      await deleteDoc(doc(db, "drivers", driver.id));
    } catch (err) {
      alert("Gagal menghapus driver: " + err.message);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 font-sans text-slate-100 antialiased selection:bg-emerald-500 selection:text-white pb-20">
      
      {/* 1. TOP HEADER */}
      <header className="sticky top-0 z-40 bg-slate-900/95 backdrop-blur-md border-b border-slate-800 px-3 sm:px-8 py-3">
        <div className="max-w-[1600px] mx-auto flex items-center justify-between gap-2">
          
          {/* Brand & Compact Badge */}
          <div className="flex items-center space-x-2 sm:space-x-2.5 min-w-0">
            <img 
              src="/aura-logo.png" 
              alt="Aura Logo" 
              className="h-8 sm:h-9 w-auto max-w-[80px] sm:max-w-[120px] object-contain shrink-0" 
            />
            <div className="min-w-0 border-l border-slate-700/80 pl-2 sm:pl-2.5">
              <div className="flex items-center space-x-1.5">
                <span className="font-extrabold text-xs sm:text-base tracking-tight text-white truncate">Aura Dispatch HQ</span>
                <span className="px-1.5 py-0.5 text-[9px] uppercase font-black bg-emerald-500/20 text-emerald-400 rounded border border-emerald-500/30 shrink-0">
                  PUSAT
                </span>
              </div>
              <p className="text-[10px] text-slate-400 truncate hidden sm:block">PT Aura Indonesia Tour • {auth.user.name}</p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center space-x-1.5 shrink-0">
            {/* Quick Action Button on Mobile (< md) */}
            <div className="md:hidden flex items-center space-x-1.5">
              {activeMainTab === 'bookings' ? (
                <button
                  onClick={() => setIsDispatchModalOpen(true)}
                  className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white text-xs font-bold rounded-xl shadow-md shadow-emerald-600/30 flex items-center gap-1 transition"
                  title="Buat Order Baru"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Order</span>
                </button>
              ) : (
                <button
                  onClick={openAddDriverModal}
                  className="px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white text-xs font-bold rounded-xl shadow-md shadow-indigo-600/30 flex items-center gap-1 transition"
                  title="Tambah Driver Baru"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Driver</span>
                </button>
              )}

              {/* Mobile Hamburger Button */}
              <button
                type="button"
                onClick={() => setIsSidebarOpen(true)}
                className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-300 border border-slate-700/80 transition active:scale-95"
                aria-label="Buka Menu Dispatcher"
                title="Menu Dispatcher"
              >
                <Menu className="w-4 h-4" />
              </button>
            </div>

            {/* Desktop Actions (>= md) */}
            <div className="hidden md:flex items-center space-x-1.5">
              {activeMainTab === 'bookings' ? (
                <div className="flex items-center space-x-1.5">
                  <button
                    type="button"
                    onClick={() => exportBookingsToCSV(filteredJobs, filterStatus)}
                    className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-750 active:scale-95 text-slate-200 border border-slate-700/80 text-xs font-bold rounded-xl flex items-center gap-1.5 transition"
                    title="Unduh Laporan Order ke Format CSV / Excel"
                  >
                    <Download className="w-3.5 h-3.5 text-teal-400" />
                    <span>Ekspor CSV</span>
                  </button>

                  <button
                    onClick={() => setIsDispatchModalOpen(true)}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white text-xs font-bold rounded-xl shadow-lg shadow-emerald-600/30 flex items-center gap-1.5 transition"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Order Baru</span>
                  </button>
                </div>
              ) : (
                <div className="flex items-center space-x-1.5">
                  <button
                    type="button"
                    onClick={() => exportDriversToCSV(drivers)}
                    className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-750 active:scale-95 text-slate-200 border border-slate-700/80 text-xs font-bold rounded-xl flex items-center gap-1.5 transition"
                    title="Unduh Daftar Armada Driver ke Format CSV / Excel"
                  >
                    <Download className="w-3.5 h-3.5 text-teal-400" />
                    <span>Ekspor Driver</span>
                  </button>

                  <button
                    onClick={openAddDriverModal}
                    className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white text-xs font-bold rounded-xl shadow-lg shadow-indigo-600/30 flex items-center gap-1.5 transition"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>Tambah Driver</span>
                  </button>
                </div>
              )}

              {/* Install PWA Button on Desktop */}
              {!isStandalone && (
                <button
                  type="button"
                  onClick={triggerInstall}
                  className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-750 text-emerald-400 border border-emerald-500/30 text-xs font-bold rounded-xl flex items-center gap-1.5 transition"
                  title="Pasang Aplikasi di HP / Desktop"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span className="hidden xl:inline">Pasang PWA</span>
                </button>
              )}

              {/* Theme Toggle Button */}
              <button
                type="button"
                onClick={onToggleTheme}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-300 border border-slate-700/80 transition"
                title={theme === 'light' ? 'Mode Gelap' : 'Mode Terang'}
              >
                {theme === 'light' ? <Moon className="w-4 h-4 text-indigo-400" /> : <Sun className="w-4 h-4 text-amber-400" />}
              </button>

              {/* Logout Button */}
              <button
                onClick={onLogout}
                className="p-2 bg-slate-800 hover:bg-slate-750 text-slate-400 hover:text-rose-400 border border-slate-700/80 rounded-xl transition"
                title="Keluar Akun"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>

        </div>

        {/* 2. PROMINENT 2-SEGMENT SWITCHER PILL */}
        <div className="max-w-[1600px] mx-auto mt-2.5 pt-2 border-t border-slate-800/60">
          <div className="grid grid-cols-2 bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs font-bold">
            <button
              onClick={() => setActiveMainTab('bookings')}
              className={`py-2 rounded-lg flex items-center justify-center gap-1.5 transition ${
                activeMainTab === 'bookings'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Briefcase className="w-3.5 h-3.5" />
              <span>Dispatch Mode ({jobs.length})</span>
            </button>

            <button
              onClick={() => setActiveMainTab('drivers')}
              className={`py-2 rounded-lg flex items-center justify-center gap-1.5 transition ${
                activeMainTab === 'drivers'
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Manajemen Driver ({drivers.length})</span>
            </button>
          </div>
        </div>
      </header>

      {/* MOBILE COLLAPSIBLE SIDEBAR DRAWER */}
      {isSidebarOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex justify-end">
          {/* Backdrop */}
          <div 
            className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm transition-opacity animate-fadeIn"
            onClick={() => setIsSidebarOpen(false)}
          />

          {/* Drawer Panel */}
          <div className="relative w-80 max-w-[85vw] bg-slate-900 border-l border-slate-800 h-full p-5 flex flex-col justify-between shadow-2xl z-10 animate-slideInRight overflow-y-auto">
            <div>
              {/* Header with Logo & Close button */}
              <div className="flex items-center justify-between pb-4 border-b border-slate-800">
                <div className="flex items-center space-x-2">
                  <img src="/aura-logo.png" alt="Aura Logo" className="h-7 w-auto object-contain" />
                  <div>
                    <span className="font-extrabold text-sm text-white block">Aura Dispatch HQ</span>
                    <span className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider">Pusat Kendali</span>
                  </div>
                </div>
                <button 
                  onClick={() => setIsSidebarOpen(false)}
                  className="p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white transition"
                  title="Tutup Menu"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Dispatcher Profile Card */}
              <div className="mt-4 p-3 bg-slate-800/60 rounded-2xl border border-slate-700/60">
                <div className="text-[10px] uppercase font-bold text-slate-400">Dispatcher Bertugas</div>
                <h3 className="font-bold text-white text-sm mt-0.5">{auth.user.name}</h3>
                <p className="text-xs text-indigo-400 font-mono mt-0.5">{auth.user.email || 'Admin Operasional'}</p>
              </div>

              {/* Main Mode Navigation Switcher */}
              <div className="mt-5 space-y-1.5">
                <div className="text-[10px] uppercase font-bold text-slate-400 px-2 mb-1.5">Mode Operasional</div>

                <button
                  onClick={() => { setActiveMainTab('bookings'); setIsSidebarOpen(false); }}
                  className={`w-full p-2.5 rounded-xl text-xs font-semibold flex items-center justify-between transition ${
                    activeMainTab === 'bookings'
                      ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Briefcase className="w-4 h-4" />
                    <span>Dispatch Mode (Order)</span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] bg-slate-950/40 text-inherit font-bold">
                    {jobs.length}
                  </span>
                </button>

                <button
                  onClick={() => { setActiveMainTab('drivers'); setIsSidebarOpen(false); }}
                  className={`w-full p-2.5 rounded-xl text-xs font-semibold flex items-center justify-between transition ${
                    activeMainTab === 'drivers'
                      ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4" />
                    <span>Manajemen Driver</span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] bg-slate-950/40 text-inherit font-bold">
                    {drivers.length}
                  </span>
                </button>
              </div>

              {/* Quick Actions */}
              <div className="mt-5 space-y-1.5">
                <div className="text-[10px] uppercase font-bold text-slate-400 px-2 mb-1.5">Aksi Cepat</div>

                <button
                  onClick={() => { setIsSidebarOpen(false); setIsDispatchModalOpen(true); }}
                  className="w-full p-2.5 bg-emerald-600/10 hover:bg-emerald-600/20 text-emerald-400 border border-emerald-500/30 rounded-xl text-xs font-bold flex items-center gap-2 transition"
                >
                  <Plus className="w-4 h-4" />
                  <span>+ Buat Order Baru</span>
                </button>

                <button
                  onClick={() => { setIsSidebarOpen(false); openAddDriverModal(); }}
                  className="w-full p-2.5 bg-indigo-600/10 hover:bg-indigo-600/20 text-indigo-400 border border-indigo-500/30 rounded-xl text-xs font-bold flex items-center gap-2 transition"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>+ Daftarkan Driver Baru</span>
                </button>
              </div>

              {/* Data Export Center */}
              <div className="mt-5 space-y-1.5">
                <div className="text-[10px] uppercase font-bold text-slate-400 px-2 mb-1.5">Ekspor Data (CSV / Excel)</div>

                <button
                  onClick={() => { setIsSidebarOpen(false); exportBookingsToCSV(filteredJobs, filterStatus); }}
                  className="w-full p-2.5 rounded-xl text-xs font-medium text-slate-300 hover:bg-slate-800 flex items-center gap-2 transition border border-slate-700/60"
                >
                  <Download className="w-4 h-4 text-teal-400" />
                  <span>Ekspor Laporan Order</span>
                </button>

                <button
                  onClick={() => { setIsSidebarOpen(false); exportDriversToCSV(drivers); }}
                  className="w-full p-2.5 rounded-xl text-xs font-medium text-slate-300 hover:bg-slate-800 flex items-center gap-2 transition border border-slate-700/60"
                >
                  <Download className="w-4 h-4 text-teal-400" />
                  <span>Ekspor Daftar Armada Driver</span>
                </button>
              </div>

              {/* Settings & Theme */}
              <div className="mt-5 space-y-1.5">
                <div className="text-[10px] uppercase font-bold text-slate-400 px-2 mb-1.5">Tampilan</div>

                <button
                  type="button"
                  onClick={onToggleTheme}
                  className="w-full p-2.5 rounded-xl text-xs font-semibold text-slate-300 hover:bg-slate-800 flex items-center justify-between transition"
                >
                  <div className="flex items-center gap-2">
                    {theme === 'light' ? <Moon className="w-4 h-4 text-indigo-400" /> : <Sun className="w-4 h-4 text-amber-400" />}
                    <span>Tema Tampilan</span>
                  </div>
                  <span className="text-[11px] text-slate-400 font-normal">
                    {theme === 'light' ? 'Mode Terang' : 'Mode Gelap'}
                  </span>
                </button>

                {!isStandalone && (
                  <button
                    type="button"
                    onClick={() => { setIsSidebarOpen(false); triggerInstall(); }}
                    className="w-full p-2.5 rounded-xl text-xs font-semibold bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-between transition active:scale-95"
                  >
                    <div className="flex items-center gap-2">
                      <Smartphone className="w-4 h-4 text-emerald-400" />
                      <span>Pasang Aplikasi di HP / PC</span>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold">
                      PWA
                    </span>
                  </button>
                )}
              </div>
            </div>

            {/* Sidebar Footer: Logout & Brand */}
            <div className="pt-4 border-t border-slate-800 space-y-3">
              <button
                type="button"
                onClick={() => { setIsSidebarOpen(false); onLogout(); }}
                className="w-full py-2.5 px-3 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition active:scale-95"
              >
                <LogOut className="w-4 h-4" />
                <span>Keluar Akun Dispatcher</span>
              </button>
              <div className="text-center text-[10px] text-slate-500">
                PT Aura Indonesia Tour • Dispatcher v2.0
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. TAB CONTENT */}
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-5 space-y-6">

        {/* ======================================================== */}
        {/* VIEW 1: LIVE BOOKINGS & DISPATCH                         */}
        {/* ======================================================== */}
        {activeMainTab === 'bookings' && (
          <>
            {/* STATS ROW */}
            <section className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-2xl">
                <div className="text-[10px] font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" /> MENUNGGU DRIVER
                </div>
                <div className="text-xl font-black text-white mt-1">{statsAvailable}</div>
                <div className="text-[10px] text-slate-500 mt-0.5">Order belum diambil</div>
              </div>

              <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-2xl">
                <div className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider flex items-center gap-1">
                  <Users className="w-3 h-3" /> SEDANG BERJALAN
                </div>
                <div className="text-xl font-black text-indigo-300 mt-1">{statsActive}</div>
                <div className="text-[10px] text-slate-500 mt-0.5">Ditugaskan ke driver</div>
              </div>

              <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-2xl">
                <div className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1">
                  <CheckCircle className="w-3 h-3" /> TIBA DI BANDARA
                </div>
                <div className="text-xl font-black text-emerald-400 mt-1">{statsCheckedIn}</div>
                <div className="text-[10px] text-slate-500 mt-0.5">Foto bukti terverifikasi</div>
              </div>

              <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-2xl">
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                  <CheckCircle className="w-3 h-3 text-slate-500" /> ORDER SELESAI
                </div>
                <div className="text-xl font-black text-slate-300 mt-1">{statsCompleted}</div>
                <div className="text-[10px] text-slate-500 mt-0.5">Tamu telah diantar</div>
              </div>

              <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-2xl col-span-2 sm:col-span-1">
                <div className="text-[10px] font-bold text-teal-400 uppercase tracking-wider flex items-center gap-1">
                  <TrendingUp className="w-3 h-3" /> TOTAL OMSET
                </div>
                <div className="text-lg font-black text-white mt-1 truncate">{formatIDR(totalVolume)}</div>
                <div className="text-[10px] text-slate-500 mt-0.5">{jobs.length} total perjalanan</div>
              </div>
            </section>

            {/* CANCELLATION REQUEST ALERT BANNER */}
            {cancellationRequests.length > 0 && (
              <div className="bg-rose-950/60 border-2 border-rose-500/70 p-3.5 rounded-2xl flex items-center justify-between gap-3 animate-pulse shadow-lg shadow-rose-950/50">
                <div className="flex items-center gap-2.5 text-rose-200 text-xs sm:text-sm font-bold">
                  <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
                  <span>Perhatian: Ada {cancellationRequests.length} driver yang meminta pembatalan order!</span>
                </div>
                <button
                  onClick={() => setFilterStatus('cancellation_requested')}
                  className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-xl shrink-0 transition shadow-md"
                >
                  Tinjau Order Batal ({cancellationRequests.length})
                </button>
              </div>
            )}

            {/* FILTERS & SEARCH BAR */}
            <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-2xl flex flex-col md:flex-row gap-2.5 justify-between items-stretch md:items-center">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Cari nama tamu, no penerbangan, bandara, driver..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700/80 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex space-x-1 bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs overflow-x-auto">
                  {[
                    { id: 'all', label: 'Semua' },
                    ...(cancellationRequests.length > 0 ? [{ id: 'cancellation_requested', label: `⚠️ Minta Batal (${cancellationRequests.length})`, isAlert: true }] : []),
                    { id: 'available', label: 'Belum Diambil' },
                    { id: 'arrived', label: 'Tiba di Bandara 📸' },
                    { id: 'in_transit', label: 'Dalam Perjalanan' },
                    { id: 'completed', label: 'Selesai' }
                  ].map(s => (
                    <button
                      key={s.id}
                      onClick={() => setFilterStatus(s.id)}
                      className={`px-2.5 py-1 rounded-lg font-semibold whitespace-nowrap transition ${
                        filterStatus === s.id
                          ? s.isAlert ? 'bg-rose-600 text-white shadow' : 'bg-indigo-600 text-white shadow'
                          : s.isAlert ? 'text-rose-400 hover:text-white bg-rose-500/10' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>

                <select
                  value={filterCategory}
                  onChange={(e) => setFilterCategory(e.target.value)}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-indigo-500"
                >
                  <option value="all">Semua Bandara</option>
                  <option value="Juanda SUB">Bandara Juanda (SUB)</option>
                  <option value="Ngurah Rai DPS">Bandara Ngurah Rai (DPS)</option>
                </select>
              </div>
            </div>

            {/* DISPATCH JOB CARDS GRID */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
              {filteredJobs.length === 0 ? (
                <div className="col-span-full py-14 text-center bg-slate-900 border border-dashed border-slate-800 rounded-2xl">
                  <Briefcase className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                  <h3 className="text-sm font-bold text-slate-300">Tidak ada order yang cocok dengan filter</h3>
                  <p className="text-xs text-slate-500 mt-0.5">Coba ganti filter atau tekan tombol "Order Baru".</p>
                </div>
              ) : (
                filteredJobs.map(job => (
                  <div 
                    key={job.id}
                    className={`bg-slate-900 border rounded-2xl p-4 shadow-xl space-y-3 relative flex flex-col justify-between transition ${
                      job.cancellationRequested 
                        ? 'border-rose-500/80 ring-2 ring-rose-500/20' 
                        : 'border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div>
                      {/* Top Bar */}
                      <div className="flex justify-between items-start">
                        <div className="flex items-center space-x-2">
                          <span className="px-2 py-0.5 text-[10px] font-bold uppercase rounded bg-slate-800 text-indigo-400 border border-slate-700">
                            {job.category}
                          </span>
                          <span className="text-xs font-mono text-slate-400 font-bold">{job.id}</span>
                        </div>

                        <div className="text-right">
                          <div className="text-base font-black text-emerald-400">{formatIDR(job.payout)}</div>
                          <div className="text-[10px] text-slate-400">{job.time}</div>
                        </div>
                      </div>

                      {/* Status Indicator Pill */}
                      <div className="mt-2">
                        {job.status === 'available' && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-amber-500/10 text-amber-300 border border-amber-500/20 rounded-lg text-xs font-bold">
                            <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping"></span>
                            Menunggu Driver Mengambil
                          </span>
                        )}

                        {job.status === 'accepted' && !job.cancellationRequested && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-blue-500/10 text-blue-300 border border-blue-500/20 rounded-lg text-xs font-bold">
                            <span className="w-2 h-2 rounded-full bg-blue-400"></span>
                            Driver Menuju Titik Jemput
                          </span>
                        )}

                        {job.status === 'arrived' && !job.cancellationRequested && (
                          <button
                            onClick={() => setInspectPhotoJob(job)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-emerald-500/10 text-emerald-300 border border-emerald-500/30 rounded-lg text-xs font-bold hover:bg-emerald-500/20 transition cursor-pointer"
                            title="Klik untuk melihat bukti foto"
                          >
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                            <span>Tiba di Bandara (Lihat Foto 📸)</span>
                          </button>
                        )}

                        {job.status === 'in_transit' && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-purple-500/10 text-purple-300 border border-purple-500/20 rounded-lg text-xs font-bold">
                            <Users className="w-3.5 h-3.5 text-purple-400" />
                            Tamu Sudah Naik • Perjalanan
                          </span>
                        )}

                        {job.status === 'completed' && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-slate-800 text-slate-300 border border-slate-700 rounded-lg text-xs font-bold">
                            <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
                            Perjalanan Selesai
                          </span>
                        )}
                      </div>

                      {/* DRIVER CANCELLATION REQUEST ALERT BOX */}
                      {job.cancellationRequested && (
                        <div className="mt-2.5 bg-rose-950/70 border border-rose-500/70 p-3 rounded-xl space-y-2 text-xs">
                          <div className="flex items-center justify-between text-rose-300 font-bold">
                            <span className="flex items-center gap-1.5">
                              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                              <span>Permintaan Batal dari Driver</span>
                            </span>
                            <span className="text-[10px] bg-rose-500/30 text-rose-200 px-2 py-0.5 rounded font-mono font-bold">
                              Mendesak
                            </span>
                          </div>
                          
                          <div className="text-[11px] text-slate-200 bg-slate-950/70 p-2 rounded-lg border border-rose-900/60">
                            <div>Driver: <strong className="text-white">{job.assignedDriverName || job.cancellationDriverName}</strong></div>
                            <div className="text-amber-300 mt-0.5">Alasan: <em>"{job.cancellationReason || 'Kendala armada'}"</em></div>
                          </div>

                          <div className="grid grid-cols-2 gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => handleReopenJob(job.id)}
                              className="py-2 px-2 bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white rounded-xl text-xs font-bold shadow-md shadow-emerald-600/30 flex items-center justify-center gap-1 transition"
                            >
                              <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                              <span>Buka Lagi untuk Semua Driver</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleRejectCancellation(job.id)}
                              className="py-2 px-2 bg-slate-800 hover:bg-slate-750 active:scale-95 text-slate-300 hover:text-white rounded-xl text-xs font-bold border border-slate-700 transition"
                            >
                              Tolak Batal
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Passenger & Flight */}
                      <div className="mt-2.5 space-y-1">
                        <div className="font-bold text-white text-sm flex items-center gap-1.5">
                          <User className="w-4 h-4 text-indigo-400 shrink-0" />
                          <span>{job.passengerName}</span>
                          <span className="text-xs text-slate-400 font-normal">({job.passengersCount} pax)</span>
                        </div>

                        {job.flightNumber && (
                          <div className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-slate-950 text-indigo-300 border border-slate-800 rounded text-[11px] font-mono">
                            <Plane className="w-3 h-3 text-indigo-400" />
                            <span>{job.flightNumber}</span>
                          </div>
                        )}
                      </div>

                      {/* Route Summary */}
                      <div className="mt-2.5 space-y-1 text-xs bg-slate-950/70 p-2 rounded-xl border border-slate-800/80">
                        <div className="flex items-start gap-2">
                          <div className="w-2 h-2 rounded-full bg-indigo-500 mt-1 shrink-0"></div>
                          <span className="text-slate-300 line-clamp-1">{job.pickupLocation}</span>
                        </div>
                        <div className="flex items-start gap-2">
                          <div className="w-2 h-2 rounded-full bg-emerald-500 mt-1 shrink-0"></div>
                          <span className="text-slate-300 line-clamp-1">{job.dropoffLocation}</span>
                        </div>
                      </div>
                    </div>

                    {/* Bottom Row */}
                    <div className="mt-2.5 pt-2.5 border-t border-slate-800 flex items-center justify-between text-xs">
                      {job.assignedDriverName ? (
                        <div>
                          <div className="text-[10px] text-slate-400 uppercase font-bold">Driver Bertugas</div>
                          <div className="font-bold text-indigo-300">{job.assignedDriverName}</div>
                          <div className="text-[10px] text-slate-400">{job.assignedVehicle || 'Armada Standar'}</div>
                        </div>
                      ) : (
                        <div className="text-slate-500 italic text-[11px]">Belum diambil (Disiarkan live)</div>
                      )}

                      {/* PHOTO AUDIT BUTTON */}
                      {job.checkinPhoto && (
                        <button
                          onClick={() => setInspectPhotoJob(job)}
                          className="p-1 rounded-lg border border-emerald-500/40 hover:border-emerald-400 bg-emerald-950/40 transition group flex items-center gap-1.5"
                        >
                          <img src={job.checkinPhoto} className="w-8 h-8 object-cover rounded" alt="Audit foto" />
                          <Eye className="w-4 h-4 text-emerald-400 group-hover:scale-110 transition" />
                        </button>
                      )}
                    </div>

                  </div>
                ))
              )}
            </div>
          </>
        )}

        {/* ======================================================== */}
        {/* VIEW 2: DRIVER FLEET ROSTER & CREDENTIAL MANAGEMENT      */}
        {/* ======================================================== */}
        {activeMainTab === 'drivers' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center bg-slate-900 border border-slate-800 p-4 rounded-2xl">
              <div>
                <h2 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
                  <Users className="w-5 h-5 text-indigo-400" />
                  <span>Daftar Armada Driver</span>
                </h2>
                <p className="text-xs text-slate-400">
                  Kelola PIN login, tipe armada kendaraan, dan status on/off duty
                </p>
              </div>

              <button
                onClick={openAddDriverModal}
                className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-indigo-600/30 flex items-center gap-1.5 transition"
              >
                <UserPlus className="w-4 h-4" />
                <span>+ Tambah Driver</span>
              </button>
            </div>

            {/* DRIVERS CARDS GRID */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
              {drivers.length === 0 ? (
                <div className="col-span-full py-14 text-center bg-slate-900 border border-dashed border-slate-800 rounded-2xl">
                  <Users className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                  <h3 className="text-sm font-bold text-slate-300">Belum ada data driver</h3>
                  <p className="text-xs text-slate-500 mt-0.5">Klik "+ Tambah Driver" untuk mendaftarkan driver pertama.</p>
                </div>
              ) : (
                drivers.map(driver => (
                  <div 
                    key={driver.id} 
                    className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-xl space-y-3.5 relative flex flex-col justify-between"
                  >
                    <div>
                      {/* Driver Card Header */}
                      <div className="flex justify-between items-start">
                        <div className="flex items-center space-x-2.5">
                          <div className="w-9 h-9 rounded-xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center font-bold text-indigo-300">
                            <User className="w-4 h-4" />
                          </div>
                          <div>
                            <h3 className="font-bold text-white text-sm">{driver.name}</h3>
                            <div className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                              <Phone className="w-3 h-3 text-slate-500" />
                              <span className="font-mono">{driver.phone}</span>
                            </div>
                          </div>
                        </div>

                        {/* Duty Status Badge */}
                        <button
                          onClick={() => handleToggleDriverStatus(driver)}
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border flex items-center gap-1 transition ${
                            driver.isActive !== false
                              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                              : 'bg-slate-800 text-slate-500 border-slate-700'
                          }`}
                          title="Klik untuk ganti status On Duty / Off Duty"
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${driver.isActive !== false ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'}`}></span>
                          <span>{driver.isActive !== false ? 'ON DUTY' : 'OFF DUTY'}</span>
                        </button>
                      </div>

                      {/* Vehicle & Credentials Info */}
                      <div className="mt-3 grid grid-cols-2 gap-2 text-xs bg-slate-950 p-2.5 rounded-xl border border-slate-800/80">
                        <div>
                          <div className="text-[10px] text-slate-500 uppercase font-bold">Armada Mobil</div>
                          <div className="font-semibold text-slate-200 mt-0.5 truncate">{driver.vehicleType}</div>
                          <div className="text-[11px] font-mono text-indigo-400 font-bold">{driver.licensePlate}</div>
                        </div>

                        <div>
                          <div className="text-[10px] text-slate-500 uppercase font-bold">Keamanan Akun</div>
                          <div className="font-semibold text-emerald-400 mt-0.5 flex items-center gap-1">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>Terenkripsi (Auth)</span>
                          </div>
                          <div className="text-[10px] text-slate-500 truncate" title={driver.id}>UID: {String(driver.id || '').slice(0, 10)}…</div>
                        </div>
                      </div>
                    </div>

                    {/* Actions Footer */}
                    <div className="pt-2.5 border-t border-slate-800 flex justify-between items-center text-xs">
                      <a
                        href={`https://wa.me/${driver.phone.replace(/\D/g, '')}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-emerald-400 hover:text-emerald-300 font-semibold flex items-center gap-1"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>Chat WhatsApp</span>
                      </a>

                      <div className="flex items-center space-x-1">
                        <button
                          onClick={() => openEditDriverModal(driver)}
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition"
                          title="Edit Data Driver"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>

                        <button
                          onClick={() => handleDeleteDriver(driver)}
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-rose-400 transition"
                          title="Hapus Driver"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                  </div>
                ))
              )}
            </div>
          </div>
        )}

      </div>

      {/* MODAL 1: ADD / EDIT DRIVER */}
      {isDriverModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-3xl p-5 space-y-3.5 shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <UserPlus className="w-5 h-5 text-indigo-400" />
                  <span>{editingDriver ? 'Edit Profil Driver' : 'Pendaftaran Driver Baru'}</span>
                </h3>
                <p className="text-xs text-slate-400">PIN masuk dan spesifikasi armada kendaraan</p>
              </div>
              <button
                onClick={() => setIsDriverModalOpen(false)}
                className="p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveDriver} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-300 mb-1">Nama Lengkap Driver *</label>
                <input
                  type="text"
                  placeholder="Contoh: Pak Joko Susanto"
                  value={driverForm.name}
                  onChange={(e) => setDriverForm({ ...driverForm, name: e.target.value })}
                  required
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">No. Handphone (Login) *</label>
                  <input
                    type="tel"
                    placeholder="081234567890"
                    value={driverForm.phone}
                    onChange={(e) => setDriverForm({ ...driverForm, phone: e.target.value })}
                    required
                    disabled={Boolean(editingDriver)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-indigo-500 disabled:opacity-60"
                  />
                </div>

                {!editingDriver ? (
                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">PIN Awal (Min. {MIN_PIN_LENGTH} Digit) *</label>
                    <div className="relative">
                      <input
                        type={showNewDriverPin ? 'text' : 'password'}
                        autoComplete="new-password"
                        minLength={MIN_PIN_LENGTH}
                        maxLength={64}
                        placeholder="Contoh: 123456"
                        value={driverForm.pin}
                        onChange={(e) => setDriverForm({ ...driverForm, pin: e.target.value })}
                        required
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-3 pr-9 py-2 text-white font-mono tracking-widest focus:outline-none focus:border-indigo-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewDriverPin((v) => !v)}
                        className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-200 transition"
                        title={showNewDriverPin ? 'Sembunyikan PIN' : 'Tampilkan PIN'}
                      >
                        {showNewDriverPin ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col justify-center bg-slate-950/70 border border-slate-800 rounded-xl px-3 py-2">
                    <span className="text-[10px] uppercase font-bold text-emerald-400">PIN Terenkripsi</span>
                    <span className="text-[10px] text-slate-400 leading-tight mt-0.5">
                      Driver mengubah PIN mandiri dari menu Ganti PIN.
                    </span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Tipe Kendaraan</label>
                  <select
                    value={driverForm.vehicleType}
                    onChange={(e) => setDriverForm({ ...driverForm, vehicleType: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="Avanza / Calya (4-Seater)">Avanza / Calya (4-Seater)</option>
                    <option value="Avanza Veloz (5-Seater)">Avanza Veloz (5-Seater)</option>
                    <option value="Alphard VIP (6-Seater)">Alphard VIP (6-Seater)</option>
                    <option value="Innova Reborn (7-Seater)">Innova Reborn (7-Seater)</option>
                    <option value="Innova Zenix (7-Seater)">Innova Zenix (7-Seater)</option>
                    <option value="HiAce Executive (11-Seater)">HiAce Executive (11-Seater)</option>
                    <option value="HiAce Minibus (12-Seater)">HiAce Minibus (12-Seater)</option>
                    <option value="HiAce Commuter (14-Seater)">HiAce Commuter (14-Seater)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Plat Nomor Kendaraan *</label>
                  <input
                    type="text"
                    placeholder="Contoh: L 1234 AB"
                    value={driverForm.licensePlate}
                    onChange={(e) => setDriverForm({ ...driverForm, licensePlate: e.target.value })}
                    required
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white uppercase focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="flex items-center space-x-2 pt-1">
                <input
                  type="checkbox"
                  id="driverActiveCheck"
                  checked={driverForm.isActive}
                  onChange={(e) => setDriverForm({ ...driverForm, isActive: e.target.checked })}
                  className="rounded bg-slate-950 border-slate-700 text-indigo-600 focus:ring-indigo-500"
                />
                <label htmlFor="driverActiveCheck" className="text-xs text-slate-300 cursor-pointer">
                  Aktif / Siap Terima Order (On Duty)
                </label>
              </div>

              <button
                type="submit"
                disabled={isSavingDriver}
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs sm:text-sm rounded-xl shadow-lg shadow-indigo-600/30 transition mt-2 disabled:opacity-50"
              >
                {isSavingDriver
                  ? 'Menyimpan & Membuat Akun Auth...'
                  : editingDriver
                    ? 'Simpan Perubahan'
                    : 'Daftarkan Driver'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: INSPECT PHOTO AUDIT */}
      {inspectPhotoJob && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-700 rounded-3xl p-5 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <div>
                <div className="text-[10px] uppercase font-bold text-emerald-400 tracking-wider">Audit Log & Verifikasi Foto Check-In</div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-400" />
                  <span>{inspectPhotoJob.id} • {inspectPhotoJob.passengerName}</span>
                </h3>
              </div>
              <button
                onClick={() => setInspectPhotoJob(null)}
                className="p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl overflow-hidden border border-slate-700 bg-slate-950 aspect-video relative flex items-center justify-center">
              <img 
                src={inspectPhotoJob.checkinPhoto} 
                className="w-full h-full object-contain" 
                alt="Foto bukti pembesaran" 
              />
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase font-bold">Driver Terverifikasi</div>
                <div className="font-bold text-white mt-0.5">{inspectPhotoJob.checkinDriver || inspectPhotoJob.assignedDriverName || 'Pak Budi'}</div>
                <div className="text-[10px] text-slate-400">{inspectPhotoJob.assignedVehicle}</div>
              </div>

              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase font-bold">Waktu Check-In</div>
                <div className="font-bold text-emerald-400 mt-0.5">{inspectPhotoJob.checkinTime || 'Tercatat'}</div>
                <div className="text-[10px] text-slate-400 truncate">{inspectPhotoJob.checkinAddress || 'Kedatangan Terminal Bandara'}</div>
              </div>
            </div>

            {/* REAL GPS SATELLITE COORDINATES BLOCK */}
            <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 text-xs flex items-center justify-between">
              <div className="min-w-0 pr-2">
                <div className="text-[10px] text-slate-400 uppercase font-bold flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                  <span>Koordinat Satelit GPS Driver</span>
                </div>
                <div className="font-mono font-bold text-indigo-300 mt-0.5 text-xs truncate">
                  {inspectPhotoJob.checkinLatitude
                    ? `${Number(inspectPhotoJob.checkinLatitude).toFixed(6)}, ${Number(inspectPhotoJob.checkinLongitude).toFixed(6)}`
                    : '-7.379700, 112.787600'}
                  {inspectPhotoJob.checkinAccuracy && (
                    <span className="text-slate-400 font-normal text-[10px] ml-1.5">(±{inspectPhotoJob.checkinAccuracy}m)</span>
                  )}
                </div>
                {inspectPhotoJob.checkinAddress && (
                  <div className="text-[11px] text-slate-300 mt-0.5 truncate">{inspectPhotoJob.checkinAddress}</div>
                )}
              </div>
              {inspectPhotoJob.checkinLatitude && (
                <a
                  href={`https://www.google.com/maps?q=${inspectPhotoJob.checkinLatitude},${inspectPhotoJob.checkinLongitude}`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold text-xs flex items-center gap-1.5 transition shadow-md shadow-indigo-600/30 shrink-0"
                  title="Buka Titik Lokasi Driver di Google Maps"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>Buka Maps ↗</span>
                </a>
              )}
            </div>

            <div className="pt-2 border-t border-slate-800 flex justify-end">
              <button
                onClick={() => setInspectPhotoJob(null)}
                className="px-5 py-2.5 bg-slate-800 hover:bg-slate-750 text-white font-bold text-xs rounded-xl transition"
              >
                Tutup Review
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: BROADCAST NEW BOOKING */}
      {isDispatchModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-700 rounded-3xl p-5 space-y-3.5 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Plus className="w-4 h-4 text-emerald-400" /> Siarkan Order Penjemputan Bandara Baru
                </h3>
                <p className="text-xs text-slate-400">Order akan langsung disiarkan secara live ke handphone seluruh driver</p>
              </div>
              <button
                onClick={() => setIsDispatchModalOpen(false)}
                className="p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateDispatch} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Kategori Bandara Hub</label>
                  <select
                    value={newJobForm.category}
                    onChange={(e) => setNewJobForm({ ...newJobForm, category: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-emerald-500"
                  >
                    <option value="Juanda SUB">Bandara Juanda (SUB) - Surabaya</option>
                    <option value="Ngurah Rai DPS">Bandara Ngurah Rai (DPS) - Bali</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Kelas Kendaraan</label>
                  <select
                    value={newJobForm.vehicleType}
                    onChange={(e) => setNewJobForm({ ...newJobForm, vehicleType: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-emerald-500"
                  >
                    <option value="Avanza / Calya (4-Seater)">Avanza / Calya (4-Seater)</option>
                    <option value="Avanza Veloz (5-Seater)">Avanza Veloz (5-Seater)</option>
                    <option value="Alphard VIP (6-Seater)">Alphard VIP (6-Seater)</option>
                    <option value="Innova Reborn (7-Seater)">Innova Reborn (7-Seater)</option>
                    <option value="Innova Zenix (7-Seater)">Innova Zenix (7-Seater)</option>
                    <option value="HiAce Executive (11-Seater)">HiAce Executive (11-Seater)</option>
                    <option value="HiAce Minibus (12-Seater)">HiAce Minibus (12-Seater)</option>
                    <option value="HiAce Commuter (14-Seater)">HiAce Commuter (14-Seater)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Nama Tamu / Penumpang *</label>
                  <input
                    type="text"
                    placeholder="Contoh: Bpk. Hendra & Keluarga"
                    value={newJobForm.passengerName}
                    onChange={(e) => setNewJobForm({ ...newJobForm, passengerName: e.target.value })}
                    required
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Nomor WhatsApp / HP Tamu</label>
                  <input
                    type="tel"
                    placeholder="+62 812-3456-7890"
                    value={newJobForm.passengerPhone}
                    onChange={(e) => setNewJobForm({ ...newJobForm, passengerPhone: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Nomor Penerbangan</label>
                  <input
                    type="text"
                    placeholder="Contoh: JT-690"
                    value={newJobForm.flightNumber}
                    onChange={(e) => setNewJobForm({ ...newJobForm, flightNumber: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Jadwal Jam Jemput</label>
                  <input
                    type="text"
                    placeholder="14:30 WIB"
                    value={newJobForm.pickupTime}
                    onChange={(e) => setNewJobForm({ ...newJobForm, pickupTime: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Tarif Driver (Rp) *</label>
                  <input
                    type="number"
                    placeholder="350000"
                    value={newJobForm.payout}
                    onChange={(e) => setNewJobForm({ ...newJobForm, payout: e.target.value })}
                    required
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1">Titik Penjemputan *</label>
                <input
                  type="text"
                  placeholder="Contoh: Bandara Juanda - Terminal 1 Kedatangan"
                  value={newJobForm.pickupLocation}
                  onChange={(e) => setNewJobForm({ ...newJobForm, pickupLocation: e.target.value })}
                  required
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1">Lokasi Tujuan Pengantaran *</label>
                <input
                  type="text"
                  placeholder="Contoh: Hotel Vasa Surabaya, HR Muhammad"
                  value={newJobForm.dropoffLocation}
                  onChange={(e) => setNewJobForm({ ...newJobForm, dropoffLocation: e.target.value })}
                  required
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1">Catatan Khusus untuk Driver</label>
                <input
                  type="text"
                  placeholder="Contoh: Siapkan nameboard 'Aura Tour - Hendra'"
                  value={newJobForm.notes}
                  onChange={(e) => setNewJobForm({ ...newJobForm, notes: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm rounded-xl shadow-lg shadow-emerald-600/30 transition mt-2"
              >
                Siarkan Order ke Seluruh Driver Sekarang
              </button>
            </form>
          </div>
        </div>
      )}

      {/* PWA INSTALL GUIDE MODAL (FOR IOS SAFARI) */}
      <PWAInstallModal 
        isOpen={showIOSModal} 
        onClose={() => setShowIOSModal(false)} 
      />

    </div>
  );
}
