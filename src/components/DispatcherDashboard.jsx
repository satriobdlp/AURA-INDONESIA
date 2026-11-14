import React, { useState } from 'react';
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
  Key
} from 'lucide-react';
import { doc, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../firebase';

export default function DispatcherDashboard({ jobs, drivers = [], auth, onLogout }) {
  const [activeMainTab, setActiveMainTab] = useState('bookings'); // 'bookings' | 'drivers'
  
  // BOOKINGS FILTERS & SEARCH
  const [filterStatus, setFilterStatus] = useState('all');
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
  const [driverForm, setDriverForm] = useState({
    name: '',
    phone: '',
    pin: '1234',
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

  // FILTERED JOBS
  const filteredJobs = jobs.filter(job => {
    const matchesStatus = filterStatus === 'all' || job.status === filterStatus;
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
      flightStatus: newJobForm.flightNumber ? 'Tracking Active' : 'Scheduled',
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
      pin: '1234',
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
      pin: driver.pin || '1234',
      vehicleType: driver.vehicleType || 'Innova Reborn (7-Seater)',
      licensePlate: driver.licensePlate || '',
      isActive: driver.isActive !== false
    });
    setIsDriverModalOpen(true);
  };

  const handleSaveDriver = async (e) => {
    e.preventDefault();
    if (!driverForm.name || !driverForm.phone || !driverForm.licensePlate) {
      alert('Mohon lengkapi Nama Driver, No. Handphone, dan Plat Nomor.');
      return;
    }

    try {
      if (editingDriver) {
        await updateDoc(doc(db, "drivers", editingDriver.id), {
          ...driverForm,
          updatedAt: Date.now()
        });
      } else {
        const newId = `DRV-${Date.now().toString().slice(-4)}`;
        await setDoc(doc(db, "drivers", newId), {
          id: newId,
          ...driverForm,
          createdAt: Date.now()
        });
      }
      setIsDriverModalOpen(false);
    } catch (err) {
      alert("Gagal menyimpan driver: " + err.message);
    }
  };

  const handleToggleDriverStatus = async (driver) => {
    try {
      await updateDoc(doc(db, "drivers", driver.id), {
        isActive: !driver.isActive
      });
    } catch (err) {
      alert("Error: " + err.message);
    }
  };

  const handleDeleteDriver = async (driver) => {
    if (confirm(`Yakin ingin menghapus driver ${driver.name} dari sistem?`)) {
      try {
        await deleteDoc(doc(db, "drivers", driver.id));
      } catch (err) {
        alert("Gagal menghapus driver: " + err.message);
      }
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 font-sans text-slate-100 antialiased selection:bg-indigo-500 selection:text-white pb-12">
      
      {/* 1. TOP DISPATCHER NAVIGATION BAR (CLEAN & NON-CROWDED) */}
      <header className="sticky top-0 z-40 bg-slate-900/95 backdrop-blur-md border-b border-slate-800 px-4 sm:px-8 py-3">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          
          {/* Brand & Compact Badge */}
          <div className="flex items-center space-x-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 via-teal-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-emerald-600/20 shrink-0">
              <Car className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center space-x-1.5">
                <span className="font-extrabold text-sm sm:text-base tracking-tight text-white">Aura Dispatch</span>
                <span className="px-1.5 py-0.5 text-[9px] uppercase font-black bg-emerald-500/20 text-emerald-400 rounded border border-emerald-500/30">
                  HQ
                </span>
              </div>
              <p className="text-[10px] text-slate-400 truncate hidden sm:block">Logged in as {auth.user.name}</p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center space-x-2 shrink-0">
            {activeMainTab === 'bookings' ? (
              <button
                onClick={() => setIsDispatchModalOpen(true)}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white text-xs font-bold rounded-xl shadow-lg shadow-emerald-600/30 flex items-center gap-1.5 transition"
              >
                <Plus className="w-4 h-4" />
                <span>+ New Booking</span>
              </button>
            ) : (
              <button
                onClick={openAddDriverModal}
                className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white text-xs font-bold rounded-xl shadow-lg shadow-indigo-600/30 flex items-center gap-1.5 transition"
              >
                <UserPlus className="w-4 h-4" />
                <span>+ Add Driver</span>
              </button>
            )}

            {/* Logout Button (No role backdoor) */}
            <button
              onClick={onLogout}
              className="p-1.5 bg-slate-800 hover:bg-slate-750 text-slate-400 hover:text-rose-400 border border-slate-700/80 rounded-xl transition"
              title="Log Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>

        </div>

        {/* 2. PROMINENT 2-SEGMENT SWITCHER PILL (ALWAYS VISIBLE & EASY TO TAP) */}
        <div className="max-w-7xl mx-auto mt-2.5 pt-2 border-t border-slate-800/60">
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
              <span>Live Orders ({jobs.length})</span>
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
              <span>Driver Fleet ({drivers.length})</span>
            </button>
          </div>
        </div>
      </header>

      {/* 3. TAB CONTENT */}
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-5 space-y-6">

        {/* ======================================================== */}
        {/* VIEW 1: LIVE BOOKINGS & DISPATCH                         */}
        {/* ======================================================== */}
        {activeMainTab === 'bookings' && (
          <>
            {/* STATS ROW */}
            <section className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-2xl">
                <div className="text-[10px] font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" /> WAITING DRIVER
                </div>
                <div className="text-xl font-black text-white mt-1">{statsAvailable}</div>
                <div className="text-[10px] text-slate-500 mt-0.5">Unclaimed rides</div>
              </div>

              <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-2xl">
                <div className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider flex items-center gap-1">
                  <Users className="w-3 h-3" /> ACTIVE EN ROUTE
                </div>
                <div className="text-xl font-black text-indigo-300 mt-1">{statsActive}</div>
                <div className="text-[10px] text-slate-500 mt-0.5">Assigned to drivers</div>
              </div>

              <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-2xl">
                <div className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1">
                  <CheckCircle className="w-3 h-3" /> CHECKED IN AT AIRPORT
                </div>
                <div className="text-xl font-black text-emerald-400 mt-1">{statsCheckedIn}</div>
                <div className="text-[10px] text-slate-500 mt-0.5">Photo proof verified</div>
              </div>

              <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-2xl">
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                  <CheckCircle className="w-3 h-3 text-slate-500" /> COMPLETED TRIPS
                </div>
                <div className="text-xl font-black text-slate-300 mt-1">{statsCompleted}</div>
                <div className="text-[10px] text-slate-500 mt-0.5">Done & dropped off</div>
              </div>

              <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-2xl col-span-2 sm:col-span-1">
                <div className="text-[10px] font-bold text-teal-400 uppercase tracking-wider flex items-center gap-1">
                  <TrendingUp className="w-3 h-3" /> TOTAL VOLUME
                </div>
                <div className="text-lg font-black text-white mt-1 truncate">{formatIDR(totalVolume)}</div>
                <div className="text-[10px] text-slate-500 mt-0.5">{jobs.length} total rides</div>
              </div>
            </section>

            {/* FILTERS & SEARCH BAR */}
            <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-2xl flex flex-col md:flex-row gap-2.5 justify-between items-stretch md:items-center">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search passenger, flight #, airport, driver..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700/80 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex space-x-1 bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs overflow-x-auto">
                  {[
                    { id: 'all', label: 'All' },
                    { id: 'available', label: 'Unclaimed' },
                    { id: 'arrived', label: 'Checked In 📸' },
                    { id: 'in_transit', label: 'In Transit' },
                    { id: 'completed', label: 'Completed' }
                  ].map(s => (
                    <button
                      key={s.id}
                      onClick={() => setFilterStatus(s.id)}
                      className={`px-2.5 py-1 rounded-lg font-semibold whitespace-nowrap transition ${
                        filterStatus === s.id
                          ? 'bg-indigo-600 text-white shadow'
                          : 'text-slate-400 hover:text-white'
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
                  <option value="all">All Airports</option>
                  <option value="Juanda SUB">Juanda (SUB)</option>
                  <option value="Ngurah Rai DPS">Ngurah Rai (DPS)</option>
                </select>
              </div>
            </div>

            {/* DISPATCH JOB CARDS GRID */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filteredJobs.length === 0 ? (
                <div className="col-span-full py-14 text-center bg-slate-900 border border-dashed border-slate-800 rounded-2xl">
                  <Briefcase className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                  <h3 className="text-sm font-bold text-slate-300">No bookings match filter</h3>
                  <p className="text-xs text-slate-500 mt-0.5">Try resetting filters or tap "+ New Booking".</p>
                </div>
              ) : (
                filteredJobs.map(job => (
                  <div 
                    key={job.id}
                    className="bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-2xl p-4 shadow-xl space-y-3 relative flex flex-col justify-between"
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
                            Awaiting Driver Claim
                          </span>
                        )}

                        {job.status === 'accepted' && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-blue-500/10 text-blue-300 border border-blue-500/20 rounded-lg text-xs font-bold">
                            <span className="w-2 h-2 rounded-full bg-blue-400"></span>
                            Assigned • En Route to Airport
                          </span>
                        )}

                        {job.status === 'arrived' && (
                          <button
                            onClick={() => setInspectPhotoJob(job)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-emerald-500/10 text-emerald-300 border border-emerald-500/30 rounded-lg text-xs font-bold hover:bg-emerald-500/20 transition cursor-pointer"
                            title="Click to view photo proof"
                          >
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                            <span>Checked In (View Photo 📸)</span>
                          </button>
                        )}

                        {job.status === 'in_transit' && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-purple-500/10 text-purple-300 border border-purple-500/20 rounded-lg text-xs font-bold">
                            <Users className="w-3.5 h-3.5 text-purple-400" />
                            Guests On-Board • In Transit
                          </span>
                        )}

                        {job.status === 'completed' && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-slate-800 text-slate-300 border border-slate-700 rounded-lg text-xs font-bold">
                            <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
                            Trip Completed
                          </span>
                        )}
                      </div>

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
                            <span className="text-slate-500">•</span>
                            <span className="text-slate-400">{job.flightStatus}</span>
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
                          <div className="text-[10px] text-slate-400 uppercase font-bold">Assigned Driver</div>
                          <div className="font-bold text-indigo-300">{job.assignedDriverName}</div>
                          <div className="text-[10px] text-slate-400">{job.assignedVehicle || 'Standard Fleet'}</div>
                        </div>
                      ) : (
                        <div className="text-slate-500 italic text-[11px]">Unassigned (Broadcast live)</div>
                      )}

                      {/* PHOTO AUDIT BUTTON */}
                      {job.checkinPhoto && (
                        <button
                          onClick={() => setInspectPhotoJob(job)}
                          className="p-1 rounded-lg border border-emerald-500/40 hover:border-emerald-400 bg-emerald-950/40 transition group flex items-center gap-1.5"
                        >
                          <img src={job.checkinPhoto} className="w-8 h-8 object-cover rounded" alt="Audit proof" />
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
                  <span>Driver Fleet Roster</span>
                </h2>
                <p className="text-xs text-slate-400">
                  Manage login PINs, vehicles, and duty status
                </p>
              </div>

              <button
                onClick={openAddDriverModal}
                className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-indigo-600/30 flex items-center gap-1.5 transition"
              >
                <UserPlus className="w-4 h-4" />
                <span>Add Driver</span>
              </button>
            </div>

            {/* DRIVERS CARDS GRID */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {drivers.length === 0 ? (
                <div className="col-span-full py-14 text-center bg-slate-900 border border-dashed border-slate-800 rounded-2xl">
                  <Users className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                  <h3 className="text-sm font-bold text-slate-300">Belum ada data driver</h3>
                  <p className="text-xs text-slate-500 mt-0.5">Klik "+ Add Driver" untuk mendaftarkan driver pertama.</p>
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
                          title="Click to toggle On Duty / Off Duty"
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
                          <div className="text-[10px] text-slate-500 uppercase font-bold">Login PIN</div>
                          <div className="font-mono font-bold text-emerald-400 mt-0.5 flex items-center gap-1">
                            <Key className="w-3 h-3" />
                            <span>{driver.pin || '1234'}</span>
                          </div>
                          <div className="text-[10px] text-slate-500">ID: {driver.id}</div>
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
                        <span>WhatsApp</span>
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
                <p className="text-xs text-slate-400">Credential login dan spesifikasi armada</p>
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
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-300 mb-1">4-Digit PIN *</label>
                  <input
                    type="password"
                    maxLength={4}
                    placeholder="1234"
                    value={driverForm.pin}
                    onChange={(e) => setDriverForm({ ...driverForm, pin: e.target.value })}
                    required
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono tracking-widest focus:outline-none focus:border-indigo-500"
                  />
                </div>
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
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs sm:text-sm rounded-xl shadow-lg shadow-indigo-600/30 transition mt-2"
              >
                {editingDriver ? 'Simpan Perubahan' : 'Daftarkan Driver'}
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
                <div className="text-[10px] uppercase font-bold text-emerald-400 tracking-wider">Audit Log & Photo Verification</div>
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
                alt="Enlarged Check-in proof" 
              />
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase font-bold">Verified Driver</div>
                <div className="font-bold text-white mt-0.5">{inspectPhotoJob.checkinDriver || inspectPhotoJob.assignedDriverName || 'Pak Budi'}</div>
                <div className="text-[10px] text-slate-400">{inspectPhotoJob.assignedVehicle}</div>
              </div>

              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase font-bold">Check-In Timestamp</div>
                <div className="font-bold text-emerald-400 mt-0.5">{inspectPhotoJob.checkinTime || 'Logged'}</div>
                <div className="text-[10px] text-slate-400">GPS Juanda SUB Arrival</div>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-800 flex justify-end">
              <button
                onClick={() => setInspectPhotoJob(null)}
                className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded-xl transition"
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
                  <Plus className="w-4 h-4 text-emerald-400" /> Broadcast New Airport Transfer
                </h3>
                <p className="text-xs text-slate-400">Will be broadcasted live to all drivers' phones</p>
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
                  <label className="block font-semibold text-slate-300 mb-1">Airport Hub Category</label>
                  <select
                    value={newJobForm.category}
                    onChange={(e) => setNewJobForm({ ...newJobForm, category: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-emerald-500"
                  >
                    <option value="Juanda SUB">Juanda Airport (SUB) - Surabaya</option>
                    <option value="Ngurah Rai DPS">Ngurah Rai Airport (DPS) - Bali</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Vehicle Class</label>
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
                  <label className="block font-semibold text-slate-300 mb-1">Passenger Name *</label>
                  <input
                    type="text"
                    placeholder="e.g. Hendra & Family"
                    value={newJobForm.passengerName}
                    onChange={(e) => setNewJobForm({ ...newJobForm, passengerName: e.target.value })}
                    required
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Passenger WhatsApp/Phone</label>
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
                  <label className="block font-semibold text-slate-300 mb-1">Flight Number</label>
                  <input
                    type="text"
                    placeholder="e.g. JT-690"
                    value={newJobForm.flightNumber}
                    onChange={(e) => setNewJobForm({ ...newJobForm, flightNumber: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Pickup Time</label>
                  <input
                    type="text"
                    placeholder="14:30 WIB"
                    value={newJobForm.pickupTime}
                    onChange={(e) => setNewJobForm({ ...newJobForm, pickupTime: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Payout (IDR) *</label>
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
                <label className="block font-semibold text-slate-300 mb-1">Pickup Location *</label>
                <input
                  type="text"
                  placeholder="e.g. Juanda Airport - Terminal 1 Arrival"
                  value={newJobForm.pickupLocation}
                  onChange={(e) => setNewJobForm({ ...newJobForm, pickupLocation: e.target.value })}
                  required
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1">Drop-off Destination *</label>
                <input
                  type="text"
                  placeholder="e.g. Vasa Hotel Surabaya, HR Muhammad"
                  value={newJobForm.dropoffLocation}
                  onChange={(e) => setNewJobForm({ ...newJobForm, dropoffLocation: e.target.value })}
                  required
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1">Special Driver Notes</label>
                <input
                  type="text"
                  placeholder="e.g. Prepare nameboard 'Aura Tour - Hendra'"
                  value={newJobForm.notes}
                  onChange={(e) => setNewJobForm({ ...newJobForm, notes: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm rounded-xl shadow-lg shadow-emerald-600/30 transition mt-2"
              >
                Broadcast to Driver Feed Now
              </button>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
