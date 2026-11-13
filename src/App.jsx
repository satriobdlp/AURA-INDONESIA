import React, { useState, useEffect, useMemo } from 'react';
import { 
  Car, 
  Plane, 
  MapPin, 
  Search, 
  CheckCircle, 
  Plus, 
  Camera, 
  Phone, 
  Clock, 
  Navigation, 
  X, 
  ShieldCheck, 
  ArrowRight, 
  User, 
  Users, 
  Briefcase, 
  Wifi, 
  WifiOff 
} from 'lucide-react';

// INITIAL SAMPLE DATA FOR AIRPORT RIDES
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
    status: 'available', // available | accepted | arrived | in_transit | completed
    notes: 'Guest requested driver with nameboard "Aura Tour - Hendra".'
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
    notes: 'VIP guest. Prepare cold mineral water bottles.'
  },
  {
    id: 'JOB-983',
    passengerName: 'Dr. Aris Setiawan',
    phone: '+62 813-2211-4455',
    pickupLocation: 'Surabaya Gubeng Train Station',
    dropoffLocation: 'Juanda Airport - Terminal 2 Departures',
    time: '17:15 WIB',
    flightNumber: 'SQ-931 (Departure)',
    flightStatus: 'Departure 19:30 WIB',
    vehicleType: 'Camry Premium Sedan',
    passengersCount: 1,
    luggageCount: 2,
    payout: 280000,
    distance: '21 km',
    estDuration: '40 mins',
    category: 'Juanda SUB',
    status: 'available',
    notes: 'Needs quick transport for international departure.'
  }
];

export default function App() {
  // STATE MANAGEMENT
  const [jobs, setJobs] = useState(INITIAL_JOBS);
  const [isOnline, setIsOnline] = useState(true);
  const [activeTab, setActiveTab] = useState('available'); // 'available' | 'rides'
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [toast, setToast] = useState(null);
  const [currentTime, setCurrentTime] = useState('');
  
  // MODALS STATE
  const [photoModalJobId, setPhotoModalJobId] = useState(null);
  const [capturedPhoto, setCapturedPhoto] = useState(null);
  const [isDispatchModalOpen, setIsDispatchModalOpen] = useState(false);

  // NEW DISPATCH FORM STATE
  const [newJobForm, setNewJobForm] = useState({
    category: 'Juanda SUB',
    passengerName: '',
    flightNumber: '',
    payout: 350000,
    pickupLocation: '',
    dropoffLocation: ''
  });

  // CLOCK TICKER
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const timeStr = now.toLocaleTimeString('id-ID', { hour12: false }) + ' WIB';
      setCurrentTime(timeStr);
    };
    updateTime();
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, []);

  // TOAST HELPER
  const showToast = (message, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 3500);
  };

  // CURRENCY FORMATTER
  const formatIDR = (amount) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0
    }).format(amount);
  };

  // METRICS DERIVED DATA
  const availableCount = useMemo(() => jobs.filter(j => j.status === 'available').length, [jobs]);
  const activeCount = useMemo(() => jobs.filter(j => ['accepted', 'arrived', 'in_transit'].includes(j.status)).length, [jobs]);
  const todayEarnings = useMemo(() => {
    return jobs.filter(j => j.status === 'completed').reduce((sum, j) => sum + j.payout, 0);
  }, [jobs]);

  // FILTERED AVAILABLE JOBS
  const filteredAvailableJobs = useMemo(() => {
    return jobs.filter(job => {
      if (job.status !== 'available') return false;
      const matchesCategory = selectedCategory === 'All' || job.category === selectedCategory;
      const q = searchQuery.toLowerCase();
      const matchesQuery = 
        job.passengerName.toLowerCase().includes(q) ||
        job.pickupLocation.toLowerCase().includes(q) ||
        job.dropoffLocation.toLowerCase().includes(q) ||
        job.flightNumber.toLowerCase().includes(q) ||
        job.id.toLowerCase().includes(q);
      return matchesCategory && matchesQuery;
    });
  }, [jobs, selectedCategory, searchQuery]);

  // ACTIVE RIDES LIST
  const activeJobs = useMemo(() => {
    return jobs.filter(j => ['accepted', 'arrived', 'in_transit'].includes(j.status));
  }, [jobs]);

  // ACTION HANDLERS
  const toggleOnline = () => {
    const nextState = !isOnline;
    setIsOnline(nextState);
    showToast(
      nextState ? 'You are now Online and available for dispatch' : 'You are now Offline',
      nextState ? 'success' : 'info'
    );
  };

  const handleTakeJob = (jobId) => {
    setJobs(prev => prev.map(job => job.id === jobId ? { ...job, status: 'accepted' } : job));
    showToast(`Job ${jobId} claimed! Moved to My Rides.`, 'success');
    setActiveTab('rides');
  };

  const handleAdvanceStatus = (jobId, nextStatus) => {
    setJobs(prev => prev.map(job => {
      if (job.id === jobId) {
        return { ...job, status: nextStatus };
      }
      return job;
    }));

    if (nextStatus === 'in_transit') {
      showToast('Passengers onboard! Ride is now in transit.', 'info');
    } else if (nextStatus === 'completed') {
      const job = jobs.find(j => j.id === jobId);
      showToast(`Ride completed! ${formatIDR(job?.payout || 0)} added to Today's Pay.`, 'success');
    }
  };

  // PHOTO VERIFICATION LOGIC
  const openPhotoModal = (jobId) => {
    setPhotoModalJobId(jobId);
    setCapturedPhoto(null);
  };

  const simulateCapture = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 400;
    canvas.height = 280;
    const ctx = canvas.getContext('2d');

    // Background gradient
    const grad = ctx.createLinearGradient(0, 0, 400, 280);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 400, 280);

    // Mock Flight Board Graphic
    ctx.fillStyle = '#4f46e5';
    ctx.fillRect(30, 30, 340, 140);
    
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('AIRPORT TERMINAL CHECK-IN PROOF', 50, 65);

    ctx.fillStyle = '#a5b4fc';
    ctx.font = '13px monospace';
    ctx.fillText('GPS LOGGED: JUANDA T1 ARRIVALS', 50, 95);
    ctx.fillText(`VERIFIED AT: ${currentTime}`, 50, 120);

    // Watermark tag
    ctx.fillStyle = '#10b981';
    ctx.fillRect(30, 190, 340, 40);
    ctx.fillStyle = '#064e3b';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('✓ DRIVER LOCATION & TIMESTAMP VERIFIED', 45, 215);

    const dataUrl = canvas.toDataURL('image/jpeg');
    setCapturedPhoto(dataUrl);
    showToast('Photo proof captured with GPS watermark stamp.', 'info');
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setCapturedPhoto(event.target.result);
        showToast('Photo uploaded from device.', 'info');
      };
      reader.readAsDataURL(file);
    }
  };

  const submitAirportCheckin = () => {
    if (!photoModalJobId || !capturedPhoto) return;
    setJobs(prev => prev.map(j => {
      if (j.id === photoModalJobId) {
        return {
          ...j,
          status: 'arrived',
          checkinPhoto: capturedPhoto,
          checkinTime: currentTime
        };
      }
      return j;
    }));
    setPhotoModalJobId(null);
    showToast('Airport check-in & photo proof transmitted to dispatch!', 'success');
  };

  // DISPATCH FORM CREATION
  const handleCreateDispatch = (e) => {
    e.preventDefault();
    if (!newJobForm.passengerName || !newJobForm.pickupLocation || !newJobForm.dropoffLocation) {
      showToast('Please complete required form fields', 'info');
      return;
    }

    const createdJob = {
      id: `JOB-${Math.floor(900 + Math.random() * 99)}`,
      passengerName: newJobForm.passengerName,
      phone: '+62 812-9988-7766',
      pickupLocation: newJobForm.pickupLocation,
      dropoffLocation: newJobForm.dropoffLocation,
      time: 'Just Now',
      flightNumber: newJobForm.flightNumber || 'N/A',
      flightStatus: 'Scheduled',
      vehicleType: 'Executive Transfer',
      passengersCount: 3,
      luggageCount: 3,
      payout: Number(newJobForm.payout) || 300000,
      distance: '18 km',
      estDuration: '30 mins',
      category: newJobForm.category,
      status: 'available',
      notes: 'Posted via Dispatch Web Console.'
    };

    setJobs(prev => [createdJob, ...prev]);
    setIsDispatchModalOpen(false);
    setNewJobForm({
      category: 'Juanda SUB',
      passengerName: '',
      flightNumber: '',
      payout: 350000,
      pickupLocation: '',
      dropoffLocation: ''
    });
    showToast(`New ride ${createdJob.id} broadcasted to feed!`, 'success');
    setActiveTab('available');
  };

  return (
    <div className="flex justify-center min-h-screen bg-slate-950 font-sans text-slate-100 antialiased selection:bg-indigo-500 selection:text-white">
      {/* MOBILE CONTAINER APP SHELL */}
      <div className="w-full max-w-md bg-slate-900 min-h-screen flex flex-col relative border-x border-slate-800/80 shadow-2xl overflow-x-hidden">

        {/* 1. TOP HEADER */}
        <header className="sticky top-0 z-30 bg-slate-900/95 backdrop-blur-md border-b border-slate-800/80 px-4 py-3.5 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 via-indigo-500 to-blue-500 flex items-center justify-center shadow-lg shadow-indigo-600/30">
              <Car className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center space-x-1.5">
                <h1 className="font-extrabold text-base tracking-tight text-white">TransPort Hub</h1>
                <span className="px-1.5 py-0.5 text-[10px] uppercase font-bold bg-indigo-500/20 text-indigo-400 rounded border border-indigo-500/30">
                  DRIVER
                </span>
              </div>
              <p className="text-xs text-slate-400 flex items-center gap-1.5 mt-0.5">
                <span className={`w-2 h-2 rounded-full ${isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-slate-500'}`}></span>
                <span className="font-medium text-[11px]">{isOnline ? 'Online & Available' : 'Offline / Off Duty'}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={toggleOnline}
              className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition-all duration-200 border flex items-center gap-1.5 ${
                isOnline
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20'
                  : 'bg-slate-800 text-slate-400 border-slate-700 hover:bg-slate-700'
              }`}
            >
              {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              <span>{isOnline ? 'Online' : 'Go Online'}</span>
            </button>
            <button
              onClick={() => setIsDispatchModalOpen(true)}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 transition"
              title="Broadcast Mock Job"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* TOAST NOTIFICATIONS */}
        {toast && (
          <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 w-11/12 max-w-sm pointer-events-none">
            <div className={`flex items-center space-x-2.5 px-4 py-3 rounded-xl shadow-2xl border text-xs backdrop-blur-md transition-all duration-300 transform translate-y-0 opacity-100 ${
              toast.type === 'success'
                ? 'bg-emerald-950/90 text-emerald-200 border-emerald-800/80'
                : 'bg-indigo-950/90 text-indigo-200 border-indigo-800/80'
            }`}>
              <CheckCircle className={`w-4 h-4 shrink-0 ${toast.type === 'success' ? 'text-emerald-400' : 'text-indigo-400'}`} />
              <span className="font-medium">{toast.message}</span>
            </div>
          </div>
        )}

        {/* 2. THREE SUMMARY METRICS CARDS */}
        <section className="bg-slate-900/60 border-b border-slate-800/80 px-4 py-3 grid grid-cols-3 gap-2 text-center">
          <div className="bg-slate-800/40 p-2.5 rounded-xl border border-slate-800/80 hover:border-slate-700 transition">
            <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">AVAILABLE</div>
            <div className="text-xl font-extrabold text-white mt-0.5">{availableCount}</div>
          </div>
          <div className="bg-slate-800/40 p-2.5 rounded-xl border border-slate-800/80 hover:border-indigo-500/30 transition">
            <div className="text-[10px] text-indigo-400 font-bold uppercase tracking-wider">MY ACTIVE</div>
            <div className="text-xl font-extrabold text-indigo-300 mt-0.5">{activeCount}</div>
          </div>
          <div className="bg-slate-800/40 p-2.5 rounded-xl border border-slate-800/80 hover:border-emerald-500/30 transition">
            <div className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider">TODAY'S PAY</div>
            <div className="text-base font-extrabold text-emerald-400 mt-0.5 tracking-tight truncate">
              {formatIDR(todayEarnings)}
            </div>
          </div>
        </section>

        {/* MAIN BODY CONTAINER */}
        <main className="flex-1 overflow-y-auto px-4 py-4 pb-28 space-y-4">

          {/* TAB 1: AVAILABLE JOBS FEED */}
          {activeTab === 'available' && (
            <section className="space-y-4 animate-fadeIn">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-lg font-bold text-white tracking-tight">Available Jobs</h2>
                  <p className="text-xs text-slate-400">Claim airport transfers posted by dispatch</p>
                </div>
                <span className="text-xs font-semibold px-2.5 py-1 bg-slate-800 text-slate-300 rounded-full border border-slate-700">
                  {filteredAvailableJobs.length} Rides
                </span>
              </div>

              {/* Search Bar & Filter Pills */}
              <div className="space-y-2.5">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search airport, passenger, flight #..."
                    className="w-full bg-slate-800/70 border border-slate-700/80 rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-indigo-500 transition shadow-inner"
                  />
                </div>

                {/* Filter Pills */}
                <div className="flex space-x-2 overflow-x-auto pb-1 no-scrollbar">
                  {['All', 'Juanda SUB', 'Ngurah Rai DPS'].map((cat) => {
                    const isActive = selectedCategory === cat;
                    const label = cat === 'All' ? 'All Airports' : cat === 'Juanda SUB' ? 'Juanda (SUB)' : 'Ngurah Rai (DPS)';
                    return (
                      <button
                        key={cat}
                        onClick={() => setSelectedCategory(cat)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap border transition ${
                          isActive
                            ? 'bg-indigo-600 text-white border-indigo-500 shadow-md shadow-indigo-600/30'
                            : 'bg-slate-800/60 text-slate-400 border-slate-700/60 hover:bg-slate-800'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Offline Warning */}
              {!isOnline && (
                <div className="text-center py-10 px-4 bg-slate-800/30 rounded-2xl border border-dashed border-slate-800">
                  <WifiOff className="w-8 h-8 text-slate-500 mx-auto mb-2" />
                  <h3 className="text-sm font-bold text-slate-300">You are currently offline</h3>
                  <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">Toggle your status to "Online" in header to view available dispatch jobs.</p>
                  <button
                    onClick={toggleOnline}
                    className="mt-4 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl transition shadow-lg shadow-indigo-600/30"
                  >
                    Go Online Now
                  </button>
                </div>
              )}

              {/* AVAILABLE JOB CARDS LIST */}
              {isOnline && (
                <div className="space-y-3.5">
                  {filteredAvailableJobs.length === 0 ? (
                    <div className="text-center py-10 px-4 bg-slate-800/30 rounded-2xl border border-dashed border-slate-800">
                      <Briefcase className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                      <h3 className="text-sm font-bold text-slate-300">No available jobs</h3>
                      <p className="text-xs text-slate-500 mt-1">There are no pending jobs matching your filters.</p>
                    </div>
                  ) : (
                    filteredAvailableJobs.map((job) => (
                      <div
                        key={job.id}
                        className="bg-slate-800/60 border border-slate-700/70 hover:border-indigo-500/50 rounded-2xl p-4 transition shadow-lg space-y-3 relative group"
                      >
                        {/* Card Header Row */}
                        <div className="flex justify-between items-start">
                          <div className="flex items-center space-x-2">
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                              {job.category}
                            </span>
                            <span className="text-[11px] text-slate-400 font-mono font-medium">{job.id}</span>
                          </div>

                          <div className="text-right">
                            <div className="text-base font-extrabold text-emerald-400 tracking-tight">
                              {formatIDR(job.payout)}
                            </div>
                            <div className="text-[10px] text-slate-400 font-medium">
                              {job.distance} • ~{job.estDuration}
                            </div>
                          </div>
                        </div>

                        {/* Passenger Info & Flight Badge */}
                        <div>
                          <div className="font-bold text-white text-sm flex items-center gap-1.5">
                            <User className="w-4 h-4 text-indigo-400 shrink-0" />
                            <span>{job.passengerName}</span>
                            <span className="text-slate-400 font-normal text-xs">({job.passengersCount} pax)</span>
                          </div>

                          {job.flightNumber && (
                            <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 bg-indigo-950/60 text-indigo-300 border border-indigo-800/50 rounded-lg text-xs font-medium">
                              <Plane className="w-3.5 h-3.5 text-indigo-400" />
                              <span>Flight {job.flightNumber}</span>
                              <span className="text-slate-500">•</span>
                              <span className="text-slate-300 text-[11px]">{job.flightStatus}</span>
                            </div>
                          )}
                        </div>

                        {/* Route Timeline */}
                        <div className="space-y-2 text-xs bg-slate-950/60 p-3 rounded-xl border border-slate-800/80">
                          <div className="flex items-start space-x-2.5">
                            <div className="w-2.5 h-2.5 rounded-full bg-indigo-500 mt-1 shrink-0 ring-4 ring-indigo-500/20"></div>
                            <div>
                              <div className="text-[9px] uppercase font-bold text-slate-400">PICKUP LOCATION</div>
                              <div className="text-slate-100 font-semibold">{job.pickupLocation}</div>
                              <div className="text-[10px] text-indigo-400 flex items-center gap-1 mt-0.5">
                                <Clock className="w-3 h-3" /> Scheduled: {job.time}
                              </div>
                            </div>
                          </div>

                          <div className="ml-1 pl-2 border-l-2 border-dashed border-slate-700 my-0.5 h-2"></div>

                          <div className="flex items-start space-x-2.5">
                            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 mt-1 shrink-0 ring-4 ring-emerald-500/20"></div>
                            <div>
                              <div className="text-[9px] uppercase font-bold text-slate-400">DESTINATION DROP-OFF</div>
                              <div className="text-slate-100 font-semibold">{job.dropoffLocation}</div>
                            </div>
                          </div>
                        </div>

                        {/* Card Bottom Row */}
                        <div className="flex items-center justify-between border-t border-slate-800 pt-3 text-xs">
                          <div className="text-slate-400 flex items-center gap-1.5 font-medium">
                            <Car className="w-4 h-4 text-slate-400" />
                            <span>{job.vehicleType}</span>
                          </div>

                          <button
                            onClick={() => handleTakeJob(job.id)}
                            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white font-bold text-xs rounded-xl shadow-lg shadow-indigo-600/30 flex items-center gap-1.5 transition"
                          >
                            <span>Take Job</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </section>
          )}

          {/* TAB 2: MY RIDES (ACTIVE WORKFLOW) */}
          {activeTab === 'rides' && (
            <section className="space-y-4 animate-fadeIn">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-lg font-bold text-white tracking-tight">My Assigned Rides</h2>
                  <p className="text-xs text-slate-400">Update check-in status and guest drop-offs</p>
                </div>
                <span className="text-xs font-semibold px-2.5 py-1 bg-indigo-500/20 text-indigo-300 rounded-full border border-indigo-500/30">
                  {activeJobs.length} Active
                </span>
              </div>

              {activeJobs.length === 0 ? (
                <div className="text-center py-14 px-4 bg-slate-800/30 rounded-2xl border border-dashed border-slate-800">
                  <Navigation className="w-10 h-10 text-slate-600 mx-auto mb-3" />
                  <h3 className="text-base font-bold text-slate-200">No active rides</h3>
                  <p className="text-xs text-slate-400 mt-1 max-w-xs mx-auto">
                    Head over to "Available Jobs" to claim an assigned transport request.
                  </p>
                  <button
                    onClick={() => setActiveTab('available')}
                    className="mt-4 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl transition shadow-lg shadow-indigo-600/30"
                  >
                    Browse Available Jobs
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {activeJobs.map((job) => (
                    <div
                      key={job.id}
                      className="bg-slate-800/90 border-2 border-indigo-500/40 rounded-2xl p-4 shadow-xl space-y-4 relative overflow-hidden"
                    >
                      {/* Status Banner Header */}
                      <div className="flex items-center justify-between pb-3 border-b border-slate-700/80">
                        <div className="flex items-center space-x-2">
                          <span className="relative flex h-3 w-3">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
                          </span>
                          <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-400">
                            {job.status === 'accepted' && 'Assigned • En Route to Pickup'}
                            {job.status === 'arrived' && 'Airport Check-In Verified'}
                            {job.status === 'in_transit' && 'Guests On-Board • In Transit'}
                          </span>
                        </div>
                        <span className="text-xs font-mono font-bold text-slate-300">{job.id}</span>
                      </div>

                      {/* Passenger Contact Bar */}
                      <div className="flex items-center justify-between bg-slate-950/70 p-3 rounded-xl border border-slate-800">
                        <div>
                          <div className="text-[10px] text-slate-400 uppercase font-bold">Passenger</div>
                          <div className="font-bold text-white text-sm">{job.passengerName}</div>
                          <div className="text-[11px] text-slate-400">{job.passengersCount} Pax • {job.vehicleType}</div>
                        </div>

                        <a
                          href={`tel:${job.phone}`}
                          className="p-3 bg-indigo-600/20 text-indigo-400 hover:bg-indigo-600/30 rounded-xl border border-indigo-500/30 transition flex items-center justify-center"
                        >
                          <Phone className="w-4 h-4" />
                        </a>
                      </div>

                      {/* Photo Verification Badge if Arrived */}
                      {job.checkinPhoto && (
                        <div className="bg-emerald-950/40 border border-emerald-800/40 rounded-xl p-2.5 flex items-center justify-between">
                          <div className="flex items-center space-x-2.5">
                            <img src={job.checkinPhoto} className="w-10 h-10 object-cover rounded-lg border border-emerald-500/40" alt="Check-in proof" />
                            <div>
                              <div className="text-xs font-bold text-emerald-300 flex items-center gap-1">
                                <CheckCircle className="w-3.5 h-3.5 text-emerald-400" /> Airport Check-in Logged
                              </div>
                              <div className="text-[10px] font-mono text-slate-400">Timestamp: {job.checkinTime}</div>
                            </div>
                          </div>
                          <span className="text-[9px] bg-emerald-900/60 text-emerald-300 px-2 py-1 rounded font-mono">
                            GPS Verified
                          </span>
                        </div>
                      )}

                      {/* Route Summary */}
                      <div className="space-y-2 text-xs">
                        <div className="flex items-start space-x-2">
                          <MapPin className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                          <div>
                            <div className="text-[9px] text-slate-400 uppercase font-bold">Pickup Location</div>
                            <div className="text-slate-100 font-medium">{job.pickupLocation}</div>
                          </div>
                        </div>

                        <div className="flex items-start space-x-2">
                          <MapPin className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                          <div>
                            <div className="text-[9px] text-slate-400 uppercase font-bold">Drop-off Destination</div>
                            <div className="text-slate-100 font-medium">{job.dropoffLocation}</div>
                          </div>
                        </div>
                      </div>

                      {/* Progressive Workflow Buttons */}
                      <div className="pt-2 border-t border-slate-800/80 space-y-2">
                        <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Ride Workflow Status</div>
                        
                        <div className="grid grid-cols-3 gap-1.5 mb-2 text-center">
                          <div className={`py-1.5 px-1 rounded-lg text-[10px] font-bold border transition ${
                            job.status === 'accepted' ? 'bg-indigo-600 text-white border-indigo-400' : 'bg-slate-950 text-slate-500 border-slate-800'
                          }`}>
                            1. Dispatched
                          </div>
                          <div className={`py-1.5 px-1 rounded-lg text-[10px] font-bold border transition ${
                            job.status === 'arrived' ? 'bg-indigo-600 text-white border-indigo-400' : 'bg-slate-950 text-slate-500 border-slate-800'
                          }`}>
                            2. Checked In
                          </div>
                          <div className={`py-1.5 px-1 rounded-lg text-[10px] font-bold border transition ${
                            job.status === 'in_transit' ? 'bg-indigo-600 text-white border-indigo-400' : 'bg-slate-950 text-slate-500 border-slate-800'
                          }`}>
                            3. In Transit
                          </div>
                        </div>

                        {/* STEP 1: PHOTO CHECKIN BUTTON */}
                        {job.status === 'accepted' && (
                          <div className="space-y-2">
                            <button
                              onClick={() => openPhotoModal(job.id)}
                              className="w-full py-3.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-extrabold text-xs sm:text-sm rounded-xl shadow-lg shadow-indigo-600/30 flex items-center justify-center space-x-2 transition active:scale-95"
                            >
                              <Camera className="w-4 h-4" />
                              <span>Check-In at Airport (Photo Proof)</span>
                            </button>
                          </div>
                        )}

                        {/* STEP 2: START TRANSIT BUTTON */}
                        {job.status === 'arrived' && (
                          <button
                            onClick={() => handleAdvanceStatus(job.id, 'in_transit')}
                            className="w-full py-3.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-extrabold text-xs sm:text-sm rounded-xl shadow-lg shadow-indigo-600/30 flex items-center justify-center space-x-2 transition active:scale-95"
                          >
                            <Users className="w-4 h-4" />
                            <span>Passengers On-Board (Start Transit)</span>
                          </button>
                        )}

                        {/* STEP 3: COMPLETE RIDE BUTTON */}
                        {job.status === 'in_transit' && (
                          <button
                            onClick={() => handleAdvanceStatus(job.id, 'completed')}
                            className="w-full py-3.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-xs sm:text-sm rounded-xl shadow-lg shadow-emerald-600/30 flex items-center justify-center space-x-2 transition animate-pulse active:scale-95"
                          >
                            <CheckCircle className="w-4 h-4" />
                            <span>Drop-Off Guests & Complete Ride ({formatIDR(job.payout)})</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

        </main>

        {/* BOTTOM NAVIGATION BAR */}
        <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md bg-slate-900/95 backdrop-blur-lg border-t border-slate-800/90 z-40 px-3 py-2 grid grid-cols-2 gap-2">
          <button
            onClick={() => setActiveTab('available')}
            className={`flex flex-col items-center justify-center py-2 rounded-xl transition ${
              activeTab === 'available'
                ? 'text-indigo-400 bg-indigo-500/10 font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Briefcase className="w-4 h-4 mb-1" />
            <span className="text-xs">Available Jobs</span>
          </button>

          <button
            onClick={() => setActiveTab('rides')}
            className={`flex flex-col items-center justify-center py-2 rounded-xl transition relative ${
              activeTab === 'rides'
                ? 'text-indigo-400 bg-indigo-500/10 font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Navigation className="w-4 h-4 mb-1" />
            <span className="text-xs">My Rides</span>
            {activeJobs.length > 0 && (
              <span className="absolute top-2 right-12 w-2 h-2 bg-indigo-500 rounded-full animate-ping"></span>
            )}
          </button>
        </nav>

        {/* PHOTO PROOF MODAL SIMULATOR */}
        {photoModalJobId && (
          <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
            <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-t-3xl sm:rounded-2xl p-5 space-y-4">
              <div className="flex justify-between items-center border-b border-slate-800 pb-3">
                <div>
                  <div className="text-[10px] uppercase font-bold text-indigo-400 tracking-wider">Step 1 Verification</div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <Camera className="w-4 h-4 text-indigo-400" /> Check-In Photo Proof
                  </h3>
                </div>
                <button
                  onClick={() => setPhotoModalJobId(null)}
                  className="p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs text-slate-300">
                Snap a photo of the airport arrival hall, flight info board, or driver nameboard to log location check-in.
              </p>

              {/* Viewfinder display frame */}
              <div className="relative w-full h-56 bg-slate-950 rounded-2xl border-2 border-indigo-500/40 overflow-hidden flex flex-col justify-between p-3">
                {!capturedPhoto ? (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-24 h-24 border-2 border-indigo-400/40 border-dashed rounded-xl flex items-center justify-center">
                      <Camera className="w-8 h-8 text-indigo-400/30" />
                    </div>
                  </div>
                ) : (
                  <img src={capturedPhoto} className="absolute inset-0 w-full h-full object-cover z-10" alt="Captured proof" />
                )}

                <div className="relative z-20 flex justify-between items-center">
                  <span className="px-2 py-1 bg-black/60 backdrop-blur-md rounded-lg text-[10px] font-mono text-emerald-400 flex items-center gap-1 border border-emerald-500/30">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span> GPS ACTIVE
                  </span>
                  <span className="px-2 py-1 bg-black/60 backdrop-blur-md rounded-lg text-[10px] font-mono text-slate-300 border border-slate-700">
                    {currentTime}
                  </span>
                </div>

                <div className="relative z-20 bg-slate-900/90 backdrop-blur-md p-2 rounded-xl border border-slate-700/80 text-[10px] font-mono text-slate-200">
                  <div className="font-bold text-indigo-300 flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-rose-400" />
                    <span>Juanda Airport Terminal 1 (-7.3797, 112.7876)</span>
                  </div>
                  <div className="text-[9px] text-slate-400 mt-0.5">Accurate to 4 meters • Verification Timestamp Logged</div>
                </div>
              </div>

              <div className="space-y-2">
                <button
                  onClick={simulateCapture}
                  className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-indigo-600/30 flex items-center justify-center gap-2 transition"
                >
                  <Camera className="w-4 h-4" />
                  <span>{capturedPhoto ? 'Retake Simulation Photo' : 'Take Simulated Photo Proof'}</span>
                </button>

                <label className="block text-center cursor-pointer py-1">
                  <span className="text-[11px] text-indigo-400 hover:text-indigo-300 underline font-medium">Or take photo with phone camera / gallery</span>
                  <input type="file" accept="image/*" capture="environment" className="hidden" onChange={handleFileUpload} />
                </label>

                <button
                  onClick={submitAirportCheckin}
                  disabled={!capturedPhoto}
                  className={`w-full py-3 font-bold text-xs rounded-xl border transition flex items-center justify-center gap-2 ${
                    capturedPhoto
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-500 shadow-lg shadow-emerald-600/30'
                      : 'bg-emerald-600/30 text-emerald-300/40 border-emerald-500/20 cursor-not-allowed'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Confirm & Send Check-In to Dispatch</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* DISPATCH NEW JOB MODAL SIMULATOR */}
        {isDispatchModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
            <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-t-3xl sm:rounded-2xl p-5 space-y-3.5 max-h-[90vh] overflow-y-auto">
              <div className="flex justify-between items-center border-b border-slate-800 pb-3">
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <Plus className="w-4 h-4 text-indigo-400" /> Dispatch New Transport Job
                  </h3>
                  <p className="text-xs text-slate-400">Simulate dispatcher broadcasting a ride</p>
                </div>
                <button
                  onClick={() => setIsDispatchModalOpen(false)}
                  className="p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleCreateDispatch} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Airport Hub Category</label>
                  <select
                    value={newJobForm.category}
                    onChange={(e) => setNewJobForm({ ...newJobForm, category: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="Juanda SUB">Juanda Airport (SUB) - Surabaya</option>
                    <option value="Ngurah Rai DPS">Ngurah Rai Airport (DPS) - Bali</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Passenger Guest Name *</label>
                  <input
                    type="text"
                    placeholder="e.g. Budi Santoso"
                    value={newJobForm.passengerName}
                    onChange={(e) => setNewJobForm({ ...newJobForm, passengerName: e.target.value })}
                    required
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Flight Number</label>
                    <input
                      type="text"
                      placeholder="e.g. GA-312"
                      value={newJobForm.flightNumber}
                      onChange={(e) => setNewJobForm({ ...newJobForm, flightNumber: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Payout (IDR)</label>
                    <input
                      type="number"
                      placeholder="350000"
                      value={newJobForm.payout}
                      onChange={(e) => setNewJobForm({ ...newJobForm, payout: e.target.value })}
                      required
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Pickup Location *</label>
                  <input
                    type="text"
                    placeholder="e.g. Juanda Terminal 1 Arrival Gate"
                    value={newJobForm.pickupLocation}
                    onChange={(e) => setNewJobForm({ ...newJobForm, pickupLocation: e.target.value })}
                    required
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Drop-off Destination *</label>
                  <input
                    type="text"
                    placeholder="e.g. JW Marriott Hotel Surabaya"
                    value={newJobForm.dropoffLocation}
                    onChange={(e) => setNewJobForm({ ...newJobForm, dropoffLocation: e.target.value })}
                    required
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-emerald-600/30 transition mt-2"
                >
                  Broadcast to Available Jobs Feed
                </button>
              </form>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
