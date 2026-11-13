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
  Smartphone, 
  Search, 
  X, 
  ShieldCheck, 
  TrendingUp, 
  Users, 
  Briefcase 
} from 'lucide-react';
import { doc, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';

export default function DispatcherDashboard({ jobs, auth, onLogout, onSwitchToDriver }) {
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

  return (
    <div className="min-h-screen bg-slate-950 font-sans text-slate-100 antialiased selection:bg-indigo-500 selection:text-white">
      
      {/* 1. TOP DISPATCHER NAVIGATION BAR */}
      <header className="sticky top-0 z-40 bg-slate-900/95 backdrop-blur-md border-b border-slate-800 px-4 sm:px-8 py-3.5 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 via-teal-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-emerald-600/20">
            <Car className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="font-extrabold text-base tracking-tight text-white">Aura TransPort</h1>
              <span className="px-2 py-0.5 text-[10px] uppercase font-bold bg-emerald-500/20 text-emerald-400 rounded-md border border-emerald-500/30">
                DISPATCHER CONTROL CENTER
              </span>
            </div>
            <p className="text-xs text-slate-400">Logged in as {auth.user.name}</p>
          </div>
        </div>

        <div className="flex items-center space-x-2 sm:space-x-3">
          <button
            onClick={() => setIsDispatchModalOpen(true)}
            className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white text-xs font-bold rounded-xl shadow-lg shadow-emerald-600/30 flex items-center gap-1.5 transition"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Broadcast New Ride</span>
            <span className="sm:hidden">New</span>
          </button>

          <button
            onClick={onSwitchToDriver}
            className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-indigo-400 border border-slate-700 text-xs font-bold rounded-xl transition flex items-center gap-1.5"
            title="Open Driver View to Test"
          >
            <Smartphone className="w-4 h-4" />
            <span className="hidden sm:inline">Driver View</span>
          </button>

          <button
            onClick={onLogout}
            className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-rose-400 border border-slate-700 rounded-xl transition"
            title="Log Out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* 2. STATS ROW */}
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-6">
        <section className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl">
            <div className="text-[11px] font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5" /> WAITING DRIVER
            </div>
            <div className="text-2xl font-black text-white mt-1">{statsAvailable}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">Unclaimed rides</div>
          </div>

          <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl">
            <div className="text-[11px] font-bold text-indigo-400 uppercase tracking-wider flex items-center gap-1">
              <Users className="w-3.5 h-3.5" /> ACTIVE EN ROUTE
            </div>
            <div className="text-2xl font-black text-indigo-300 mt-1">{statsActive}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">Assigned to drivers</div>
          </div>

          <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl">
            <div className="text-[11px] font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1">
              <CheckCircle className="w-3.5 h-3.5" /> CHECKED IN AT AIRPORT
            </div>
            <div className="text-2xl font-black text-emerald-400 mt-1">{statsCheckedIn}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">Photo proof verified</div>
          </div>

          <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl">
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
              <CheckCircle className="w-3.5 h-3.5 text-slate-500" /> COMPLETED TRIPS
            </div>
            <div className="text-2xl font-black text-slate-300 mt-1">{statsCompleted}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">Done & dropped off</div>
          </div>

          <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl col-span-2 sm:col-span-1">
            <div className="text-[11px] font-bold text-teal-400 uppercase tracking-wider flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5" /> TOTAL VOLUME
            </div>
            <div className="text-xl font-black text-white mt-1 truncate">{formatIDR(totalVolume)}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">{jobs.length} total rides</div>
          </div>
        </section>

        {/* 3. FILTERS & SEARCH BAR */}
        <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl flex flex-col md:flex-row gap-3 justify-between items-stretch md:items-center">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              placeholder="Search passenger, flight #, airport, driver..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700/80 rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Status Pills */}
            <div className="flex space-x-1 bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs">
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
                  className={`px-3 py-1 rounded-lg font-semibold transition ${
                    filterStatus === s.id
                      ? 'bg-indigo-600 text-white shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            {/* Airport Hub Selector */}
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-indigo-500"
            >
              <option value="all">All Airports</option>
              <option value="Juanda SUB">Juanda (SUB)</option>
              <option value="Ngurah Rai DPS">Ngurah Rai (DPS)</option>
            </select>
          </div>
        </div>

        {/* 4. DISPATCH JOB CARDS GRID */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredJobs.length === 0 ? (
            <div className="col-span-full py-16 text-center bg-slate-900 border border-dashed border-slate-800 rounded-3xl">
              <Briefcase className="w-10 h-10 text-slate-600 mx-auto mb-2" />
              <h3 className="text-base font-bold text-slate-300">No bookings match filter</h3>
              <p className="text-xs text-slate-500 mt-1">Try resetting filters or click "Broadcast New Ride".</p>
            </div>
          ) : (
            filteredJobs.map(job => (
              <div 
                key={job.id}
                className="bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-2xl p-4 shadow-xl space-y-3.5 relative flex flex-col justify-between"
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
                  <div className="mt-2.5">
                    {job.status === 'available' && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-amber-500/10 text-amber-300 border border-amber-500/20 rounded-lg text-xs font-bold">
                        <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping"></span>
                        Awaiting Driver Claim
                      </span>
                    )}

                    {job.status === 'accepted' && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-blue-500/10 text-blue-300 border border-blue-500/20 rounded-lg text-xs font-bold">
                        <span className="w-2 h-2 rounded-full bg-blue-400"></span>
                        Assigned • En Route to Airport
                      </span>
                    )}

                    {job.status === 'arrived' && (
                      <button
                        onClick={() => setInspectPhotoJob(job)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-500/10 text-emerald-300 border border-emerald-500/30 rounded-lg text-xs font-bold hover:bg-emerald-500/20 transition cursor-pointer"
                        title="Click to view photo proof"
                      >
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Checked In (View Photo 📸)</span>
                      </button>
                    )}

                    {job.status === 'in_transit' && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-purple-500/10 text-purple-300 border border-purple-500/20 rounded-lg text-xs font-bold">
                        <Users className="w-3.5 h-3.5 text-purple-400" />
                        Guests On-Board • In Transit
                      </span>
                    )}

                    {job.status === 'completed' && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-800 text-slate-300 border border-slate-700 rounded-lg text-xs font-bold">
                        <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
                        Trip Completed
                      </span>
                    )}
                  </div>

                  {/* Passenger & Flight */}
                  <div className="mt-3 space-y-1">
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
                  <div className="mt-3 space-y-1.5 text-xs bg-slate-950/70 p-2.5 rounded-xl border border-slate-800/80">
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

                {/* Bottom Row: Assigned Driver or Photo Thumbnail */}
                <div className="mt-3 pt-3 border-t border-slate-800 flex items-center justify-between text-xs">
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
                      <img src={job.checkinPhoto} className="w-9 h-9 object-cover rounded" alt="Audit proof" />
                      <Eye className="w-4 h-4 text-emerald-400 group-hover:scale-110 transition" />
                    </button>
                  )}
                </div>

              </div>
            ))
          )}
        </div>
      </div>

      {/* PHOTO AUDIT INSPECTOR MODAL */}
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

            {/* Big Photo Preview */}
            <div className="rounded-2xl overflow-hidden border border-slate-700 bg-slate-950 aspect-video relative flex items-center justify-center">
              <img 
                src={inspectPhotoJob.checkinPhoto} 
                className="w-full h-full object-contain" 
                alt="Enlarged Check-in proof" 
              />
            </div>

            {/* Audit Metadata Cards */}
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

      {/* DISPATCH NEW BOOKING MODAL */}
      {isDispatchModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-700 rounded-3xl p-6 space-y-4 max-h-[90vh] overflow-y-auto">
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

            <form onSubmit={handleCreateDispatch} className="space-y-3.5 text-xs">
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
                    <option value="Innova Reborn (7-Seater)">Innova Reborn (7-Seater)</option>
                    <option value="HiAce Executive (11-Seater)">HiAce Executive (11-Seater)</option>
                    <option value="Avanza Veloz (5-Seater)">Avanza Veloz (5-Seater)</option>
                    <option value="Alphard VIP (6-Seater)">Alphard VIP (6-Seater)</option>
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
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm rounded-xl shadow-lg shadow-emerald-600/30 transition mt-3"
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
