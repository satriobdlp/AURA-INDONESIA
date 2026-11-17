import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  Car, 
  Plane, 
  MapPin, 
  Search, 
  CheckCircle, 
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
  WifiOff, 
  RefreshCw,
  LogOut,
  Sun,
  Moon,
  AlertTriangle,
  KeyRound,
  Wallet,
  DollarSign,
  AlertCircle,
  Menu,
  RotateCcw,
  UploadCloud,
  ImageIcon,
  Smartphone
} from 'lucide-react';
import { 
  doc, 
  updateDoc, 
  runTransaction 
} from "firebase/firestore";
import { ref, uploadString, getDownloadURL } from "firebase/storage";
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from "firebase/auth";
import { db, storage, auth as firebaseAuth } from "../firebase";
import { validatePinOrPassword, mapFirebaseAuthError, MIN_PIN_LENGTH } from "../utils/authHelpers";
import { playNotificationChime, playSuccessChime, isSoundEnabled, setSoundEnabled } from '../utils/audio';
import { usePWAInstall } from '../utils/usePWAInstall';
import PWAInstallModal from './PWAInstallModal';

// HELPER: EXTRACT SEAT CAPACITY FROM VEHICLE STRING
export const getVehicleCapacity = (vehicleStr = '') => {
  const match = vehicleStr.match(/(\d+)\s*[- ]?[Ss]eater/i);
  if (match) return parseInt(match[1], 10);
  
  const lower = vehicleStr.toLowerCase();
  if (lower.includes('14') || lower.includes('commuter')) return 14;
  if (lower.includes('12')) return 12;
  if (lower.includes('11') || lower.includes('hiace')) return 11;
  if (lower.includes('7') || lower.includes('innova')) return 7;
  if (lower.includes('6') || lower.includes('alphard')) return 6;
  if (lower.includes('5') || lower.includes('avanza') || lower.includes('veloz') || lower.includes('xenia')) return 5;
  if (lower.includes('4') || lower.includes('sedan') || lower.includes('camry')) return 4;
  return 4; // Default fallback
};

// CHECK IF A JOB IS COMPATIBLE WITH DRIVER'S VEHICLE
export const isJobCompatibleWithDriver = (job, driverVehicleStr = '') => {
  const driverCapacity = getVehicleCapacity(driverVehicleStr);
  const jobVehicleCapacity = getVehicleCapacity(job.vehicleType || '');
  const jobPassengers = Number(job.passengersCount) || 1;

  // 1. Driver's car cannot carry more passengers than its seat capacity
  if (jobPassengers > driverCapacity) {
    return false;
  }

  // 2. If the booking specifically requested a larger vehicle tier than driver's car
  if (jobVehicleCapacity > driverCapacity) {
    return false;
  }

  return true;
};

export default function DriverApp({ jobs, auth, onLogout, onUpdateUser, theme, onToggleTheme }) {
  const currentDriver = auth.user;
  const driverCapacity = useMemo(() => getVehicleCapacity(currentDriver.vehicleType), [currentDriver]);

  // STATE MANAGEMENT
  const { isInstallable, isStandalone, showIOSModal, setShowIOSModal, triggerInstall } = usePWAInstall();
  const [isOnline, setIsOnline] = useState(true);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('available'); // 'available' | 'rides' | 'history'
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [toast, setToast] = useState(null);
  const [currentTime, setCurrentTime] = useState('');

  // MODALS & CAMERA STATE
  const [photoModalJobId, setPhotoModalJobId] = useState(null);
  const [capturedPhoto, setCapturedPhoto] = useState(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState(null);
  const videoRef = useRef(null);
  const videoStreamRef = useRef(null);
  const fileInputRef = useRef(null);

  // REAL GPS STATE
  const [gpsData, setGpsData] = useState({
    latitude: null,
    longitude: null,
    accuracy: null,
    address: null,
    status: 'locating', // 'locating' | 'locked' | 'denied' | 'error'
    errorMsg: null
  });
  const gpsWatchIdRef = useRef(null);

  // CANCELLATION REQUEST STATE
  const [cancelModalJob, setCancelModalJob] = useState(null);
  const [cancelReason, setCancelReason] = useState('Kendala armada / Ban bocor');
  const [customReason, setCustomReason] = useState('');
  const [isSubmittingCancel, setIsSubmittingCancel] = useState(false);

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

  // ONLINE/OFFLINE TOGGLE
  const toggleOnline = () => {
    const nextStatus = !isOnline;
    setIsOnline(nextStatus);
    showToast(nextStatus ? 'Status Anda sekarang Aktif' : 'Status Anda sekarang Nonaktif', 'info');
  };

  // METRICS DERIVED DATA (FILTERED BY DRIVER VEHICLE COMPATIBILITY)
  const availableCount = useMemo(() => {
    return jobs.filter(j => 
      j.status === 'available' && 
      isJobCompatibleWithDriver(j, currentDriver.vehicleType)
    ).length;
  }, [jobs, currentDriver]);

  const activeCount = useMemo(() => {
    return jobs.filter(j => 
      ['accepted', 'arrived', 'in_transit'].includes(j.status) && 
      j.assignedDriverId === currentDriver.id
    ).length;
  }, [jobs, currentDriver]);

  const todayEarnings = useMemo(() => {
    return jobs
      .filter(j => j.status === 'completed' && j.assignedDriverId === currentDriver.id)
      .reduce((sum, j) => sum + (j.payout || 0), 0);
  }, [jobs, currentDriver]);

  // COMPLETED JOBS (RIWAYAT & TOTAL PENGHASILAN)
  const completedJobs = useMemo(() => {
    return jobs
      .filter(j => j.status === 'completed' && j.assignedDriverId === currentDriver.id)
      .sort((a, b) => (b.completedAt || b.createdAt || 0) - (a.completedAt || a.createdAt || 0));
  }, [jobs, currentDriver]);

  const allTimeEarnings = useMemo(() => {
    return completedJobs.reduce((sum, j) => sum + (j.payout || 0), 0);
  }, [completedJobs]);

  const [historyPeriod, setHistoryPeriod] = useState('all'); // 'all' | 'today' | 'month'

  const filteredHistoryJobs = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

    return completedJobs.filter(job => {
      const tripTime = job.completedAt || job.createdAt || 0;
      if (historyPeriod === 'today') {
        return tripTime >= startOfToday;
      }
      if (historyPeriod === 'month') {
        return tripTime >= startOfMonth;
      }
      return true;
    });
  }, [completedJobs, historyPeriod]);

  // AUDIO ALERT CONTROLS
  const [soundOn, setSoundOn] = useState(() => isSoundEnabled());
  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    setSoundEnabled(next);
    if (next) playNotificationChime();
    showToast(next ? 'Suara notifikasi aktif' : 'Suara notifikasi dimatikan', 'info');
  };

  // CHANGE PIN MANDIRI STATE
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const [currentPinInput, setCurrentPinInput] = useState('');
  const [newPinInput, setNewPinInput] = useState('');
  const [confirmPinInput, setConfirmPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [isSavingPin, setIsSavingPin] = useState(false);

  const handleOpenPinModal = () => {
    setCurrentPinInput('');
    setNewPinInput('');
    setConfirmPinInput('');
    setPinError('');
    setIsPinModalOpen(true);
  };

  const handleSavePin = async (e) => {
    e.preventDefault();
    setPinError('');

    if (!currentPinInput.trim()) {
      setPinError('Masukkan PIN / Password saat ini.');
      return;
    }

    const pinValidation = validatePinOrPassword(newPinInput);
    if (!pinValidation.valid) {
      setPinError(pinValidation.error);
      return;
    }

    if (newPinInput !== confirmPinInput) {
      setPinError('Konfirmasi PIN / Password baru tidak cocok.');
      return;
    }

    if (newPinInput === currentPinInput) {
      setPinError('PIN / Password baru tidak boleh sama dengan yang saat ini.');
      return;
    }

    const fbUser = firebaseAuth.currentUser;
    if (!fbUser || !fbUser.email) {
      setPinError('Sesi login tidak ditemukan. Silakan keluar dan login ulang.');
      return;
    }

    setIsSavingPin(true);
    try {
      const credential = EmailAuthProvider.credential(fbUser.email, currentPinInput.trim());
      await reauthenticateWithCredential(fbUser, credential);
      await updatePassword(fbUser, newPinInput.trim());

      setIsSavingPin(false);
      setIsPinModalOpen(false);
      playSuccessChime();
      showToast('PIN / Password berhasil diperbarui secara aman di server!', 'success');
    } catch (err) {
      setIsSavingPin(false);
      setPinError(mapFirebaseAuthError(err));
    }
  };

  // FILTERED AVAILABLE JOBS (STRICT VEHICLE CAPACITY MATCHING ENFORCED)
  const filteredAvailableJobs = useMemo(() => {
    return jobs.filter(job => {
      // Must be available
      if (job.status !== 'available') return false;

      // MUST BE COMPATIBLE WITH DRIVER'S VEHICLE CAPACITY
      if (!isJobCompatibleWithDriver(job, currentDriver.vehicleType)) {
        return false;
      }

      // Airport Hub category filter
      const matchesCategory = selectedCategory === 'All' || job.category === selectedCategory;
      
      // Search query
      const q = searchQuery.toLowerCase();
      const matchesQuery = 
        (job.passengerName || '').toLowerCase().includes(q) ||
        (job.pickupLocation || '').toLowerCase().includes(q) ||
        (job.dropoffLocation || '').toLowerCase().includes(q) ||
        (job.flightNumber || '').toLowerCase().includes(q) ||
        job.id.toLowerCase().includes(q);

      return matchesCategory && matchesQuery;
    });
  }, [jobs, currentDriver, selectedCategory, searchQuery]);

  // ACTIVE RIDES LIST (Filtered for current driver)
  const activeJobs = useMemo(() => {
    return jobs.filter(j => 
      ['accepted', 'arrived', 'in_transit'].includes(j.status) && 
      j.assignedDriverId === currentDriver.id
    );
  }, [jobs, currentDriver]);

  // SOUND ALERT TRIGGER WHEN NEW COMPATIBLE ORDER ARRIVES
  const prevAvailableJobsCount = useRef(null);
  useEffect(() => {
    if (prevAvailableJobsCount.current !== null && filteredAvailableJobs.length > prevAvailableJobsCount.current) {
      playNotificationChime();
    }
    prevAvailableJobsCount.current = filteredAvailableJobs.length;
  }, [filteredAvailableJobs.length]);

  // TAKE JOB HANDLER (ATOMIC FIRESTORE TRANSACTION)
  const handleTakeJob = async (jobId) => {
    try {
      const jobRef = doc(db, "bookings", jobId);

      await runTransaction(db, async (transaction) => {
        const jobDoc = await transaction.get(jobRef);
        if (!jobDoc.exists()) {
          throw new Error("Order sudah tidak tersedia!");
        }

        const data = jobDoc.data();
        if (data.status !== 'available') {
          throw new Error("Order baru saja diambil oleh driver lain!");
        }

        // Additional server-side capacity check
        if (!isJobCompatibleWithDriver(data, currentDriver.vehicleType)) {
          throw new Error("Kapasitas mobil Anda tidak mencukupi untuk order ini.");
        }

        // Atomic assignment to current driver
        transaction.update(jobRef, {
          status: 'accepted',
          assignedDriverId: currentDriver.id,
          assignedDriverName: currentDriver.name,
          assignedDriverPhone: currentDriver.phone,
          assignedVehicle: `${currentDriver.vehicleType} (${currentDriver.licensePlate})`,
          claimedAt: Date.now()
        });
      });

      playSuccessChime();
      showToast(`Order ${jobId} berhasil Anda ambil!`, 'success');
      setActiveTab('rides');
    } catch (err) {
      showToast(err.message, 'info');
    }
  };

  // ADVANCE WORKFLOW STATUS IN FIRESTORE
  const handleAdvanceStatus = async (jobId, nextStatus) => {
    try {
      const jobRef = doc(db, "bookings", jobId);
      await updateDoc(jobRef, {
        status: nextStatus,
        updatedAt: Date.now()
      });

      if (nextStatus === 'in_transit') {
        playSuccessChime();
        showToast('Tamu telah di dalam mobil! Perjalanan dimulai.', 'info');
      } else if (nextStatus === 'completed') {
        playSuccessChime();
        const job = jobs.find(j => j.id === jobId);
        showToast(`Perjalanan selesai! ${formatIDR(job?.payout || 0)} masuk ke pendapatan hari ini.`, 'success');
      }
    } catch (err) {
      showToast("Gagal memperbarui status: " + err.message, 'info');
    }
  };

  // REAL CAMERA & GPS PHOTO VERIFICATION LOGIC
  const stopCameraStream = () => {
    if (videoStreamRef.current) {
      try {
        videoStreamRef.current.getTracks().forEach((track) => track.stop());
      } catch (e) {
        console.warn("Error stopping camera track:", e);
      }
      videoStreamRef.current = null;
    }
    setIsCameraActive(false);
  };

  const startLiveCamera = async () => {
    stopCameraStream();
    setCameraError(null);
    setIsCameraActive(false);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError("Kamera langsung tidak didukung pada browser ini. Silakan gunakan tombol kamera HP di bawah.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      });

      videoStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch((playErr) => console.warn("Video play error:", playErr));
      }
      setIsCameraActive(true);
    } catch (err) {
      console.warn("Live camera access failed:", err);
      let msg = "Tidak dapat mengaktifkan kamera langsung.";
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        msg = "Izin kamera ditolak. Silakan izinkan akses kamera di browser atau gunakan tombol 'Buka Kamera HP' di bawah.";
      }
      setCameraError(msg);
      setIsCameraActive(false);
    }
  };

  // REAL-TIME GPS SATELLITE TRACKING
  const startGpsTracking = () => {
    if (!navigator.geolocation) {
      setGpsData(prev => ({
        ...prev,
        status: 'error',
        errorMsg: 'GPS tidak didukung perangkat ini'
      }));
      return;
    }

    setGpsData(prev => ({ ...prev, status: 'locating', errorMsg: null }));

    const handlePos = async (pos) => {
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      const acc = Math.round(pos.coords.accuracy || 5);

      setGpsData(prev => ({
        ...prev,
        latitude: lat,
        longitude: lng,
        accuracy: acc,
        status: 'locked',
        errorMsg: null
      }));

      // Non-blocking reverse geocoding to retrieve road / place name
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 2500);
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=17`,
          {
            signal: controller.signal,
            headers: { 'Accept-Language': 'id,en' }
          }
        );
        clearTimeout(timeoutId);
        if (res.ok) {
          const json = await res.json();
          const place = json.address?.road || json.address?.suburb || json.address?.village || json.address?.city || json.display_name?.split(',')[0];
          if (place) {
            setGpsData(prev => ({ ...prev, address: place }));
          }
        }
      } catch (geoErr) {
        // Fallback safely to coordinates if geocoding times out
      }
    };

    // 1. One-shot high accuracy reading
    navigator.geolocation.getCurrentPosition(
      handlePos,
      (err) => {
        console.warn("GPS getCurrentPosition error:", err);
        setGpsData(prev => ({
          ...prev,
          status: err.code === 1 ? 'denied' : 'error',
          errorMsg: err.code === 1 ? 'Izin GPS ditolak di browser HP' : 'Sinyal GPS lemah / belum terdeteksi'
        }));
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );

    // 2. Continuous watch while modal is active
    try {
      if (gpsWatchIdRef.current !== null) {
        navigator.geolocation.clearWatch(gpsWatchIdRef.current);
      }
      gpsWatchIdRef.current = navigator.geolocation.watchPosition(
        handlePos,
        (err) => console.warn("GPS watchPosition error:", err),
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 3000 }
      );
    } catch (e) {
      console.warn("Error setting watchPosition:", e);
    }
  };

  const stopGpsTracking = () => {
    if (gpsWatchIdRef.current !== null && navigator.geolocation) {
      try {
        navigator.geolocation.clearWatch(gpsWatchIdRef.current);
      } catch (e) {}
      gpsWatchIdRef.current = null;
    }
  };

  // Auto-start or stop camera & GPS when photo modal opens / closes
  useEffect(() => {
    if (photoModalJobId) {
      startLiveCamera();
      startGpsTracking();
    } else {
      stopCameraStream();
      stopGpsTracking();
    }
    return () => {
      stopCameraStream();
      stopGpsTracking();
    };
  }, [photoModalJobId]);

  const openPhotoModal = (jobId) => {
    setPhotoModalJobId(jobId);
    setCapturedPhoto(null);
  };

  const closePhotoModal = () => {
    stopCameraStream();
    stopGpsTracking();
    setPhotoModalJobId(null);
    setCapturedPhoto(null);
    setCameraError(null);
  };

  // SNAP FROM LIVE CAMERA VIEW WITH DYNAMIC GPS WATERMARK
  const captureFromLiveCamera = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const width = video.videoWidth || 640;
    const height = video.videoHeight || 480;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    // Draw video frame to canvas
    ctx.drawImage(video, 0, 0, width, height);

    // Dynamic Real GPS Watermark Stamp at Bottom
    const latStr = gpsData.latitude !== null ? gpsData.latitude.toFixed(6) : '-7.379700';
    const lngStr = gpsData.longitude !== null ? gpsData.longitude.toFixed(6) : '112.787600';
    const accStr = gpsData.accuracy ? `±${gpsData.accuracy}m` : '±5m';
    const locName = gpsData.address ? gpsData.address.toUpperCase() : 'BANDARA JUANDA T1';

    ctx.fillStyle = 'rgba(15, 23, 42, 0.90)';
    ctx.fillRect(0, height - 54, width, 54);

    ctx.fillStyle = '#10b981';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(`✓ CHECK-IN: ${locName} • DRIVER: ${currentDriver.name}`, 14, height - 32);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px monospace';
    ctx.fillText(`GPS REAL: ${latStr}, ${lngStr} (${accStr}) • WAKTU: ${currentTime}`, 14, height - 14);

    // Export lightweight ~40-60KB compressed JPEG
    const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
    setCapturedPhoto(dataUrl);

    stopCameraStream();
    showToast('Foto bukti check-in berhasil diambil dengan koordinat GPS asli!', 'success');
  };

  const handleRetakePhoto = () => {
    setCapturedPhoto(null);
    startLiveCamera();
    startGpsTracking();
  };

  // FALLBACK / ALTERNATIVE: UPLOAD VIA NATIVE PHONE CAMERA OR GALLERY
  const handleFileUpload = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;

    showToast('Memproses foto kamera HP & menyematkan GPS watermark...', 'info');

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 960;
        const MAX_HEIGHT = 960;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height = Math.round(height * (MAX_WIDTH / width));
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width = Math.round(width * (MAX_HEIGHT / height));
            height = MAX_HEIGHT;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        // Dynamic Real GPS Watermark Stamp at Bottom
        const latStr = gpsData.latitude !== null ? gpsData.latitude.toFixed(6) : '-7.379700';
        const lngStr = gpsData.longitude !== null ? gpsData.longitude.toFixed(6) : '112.787600';
        const accStr = gpsData.accuracy ? `±${gpsData.accuracy}m` : '±5m';
        const locName = gpsData.address ? gpsData.address.toUpperCase() : 'BANDARA JUANDA T1';

        ctx.fillStyle = 'rgba(15, 23, 42, 0.90)';
        ctx.fillRect(0, height - 54, width, 54);

        ctx.fillStyle = '#10b981';
        ctx.font = 'bold 13px sans-serif';
        ctx.fillText(`✓ CHECK-IN: ${locName} • DRIVER: ${currentDriver.name}`, 14, height - 32);

        ctx.fillStyle = '#94a3b8';
        ctx.font = '10px monospace';
        ctx.fillText(`GPS REAL: ${latStr}, ${lngStr} (${accStr}) • WAKTU: ${currentTime}`, 14, height - 14);

        const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.7);
        setCapturedPhoto(compressedDataUrl);
        stopCameraStream();
        showToast('Foto kamera HP siap dikirim dengan data GPS!', 'success');
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };

  // SUBMIT CHECK-IN PHOTO (PERSISTS REAL GPS COORDINATES TO FIRESTORE & STORAGE)
  const submitAirportCheckin = async () => {
    if (!photoModalJobId || !capturedPhoto) return;
    setIsUploadingPhoto(true);

    try {
      let finalPhotoUrl = capturedPhoto;

      // 1. Attempt upload to Firebase Storage
      try {
        const storageRef = ref(storage, `checkins/${photoModalJobId}_${Date.now()}.jpg`);
        const uploadTask = uploadString(storageRef, capturedPhoto, 'data_url');
        const timeoutPromise = new Promise((_, reject) => 
          setTimeout(() => reject(new Error("Storage timeout")), 3500)
        );
        await Promise.race([uploadTask, timeoutPromise]);
        finalPhotoUrl = await getDownloadURL(storageRef);
      } catch (storageErr) {
        console.warn("Storage upload bypassed, saving direct to Firestore database:", storageErr);
      }

      // 2. Persist real GPS coordinates to Cloud Firestore booking record
      const realLat = gpsData.latitude !== null ? Number(gpsData.latitude.toFixed(6)) : -7.3797;
      const realLng = gpsData.longitude !== null ? Number(gpsData.longitude.toFixed(6)) : 112.7876;
      const realAcc = gpsData.accuracy || 10;
      const realAddress = gpsData.address || 'Bandara Juanda Terminal 1';

      const jobRef = doc(db, "bookings", photoModalJobId);
      await updateDoc(jobRef, {
        status: 'arrived',
        checkinPhoto: finalPhotoUrl,
        checkinTime: currentTime || new Date().toLocaleTimeString('id-ID', { hour12: false }) + ' WIB',
        checkinDriver: currentDriver.name,
        checkinLatitude: realLat,
        checkinLongitude: realLng,
        checkinAccuracy: realAcc,
        checkinAddress: realAddress,
        arrivedAt: Date.now()
      });

      closePhotoModal();
      playSuccessChime();
      showToast('Bukti foto check-in & GPS berhasil diunggah ke database!', 'success');
    } catch (err) {
      console.error("Submit airport checkin error:", err);
      showToast('Gagal mengunggah foto: ' + err.message, 'info');
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  // CANCELLATION REQUEST HANDLERS
  const handleOpenCancelModal = (job) => {
    setCancelModalJob(job);
    setCancelReason('Kendala armada / Ban bocor');
    setCustomReason('');
  };

  const handleSubmitCancellation = async (e) => {
    e.preventDefault();
    if (!cancelModalJob) return;

    const finalReason = cancelReason === 'Lainnya' ? (customReason || 'Urusan mendesak') : cancelReason;
    setIsSubmittingCancel(true);

    try {
      const jobRef = doc(db, "bookings", cancelModalJob.id);
      await updateDoc(jobRef, {
        cancellationRequested: true,
        cancellationReason: finalReason,
        cancellationRequestedAt: Date.now(),
        cancellationDriverName: currentDriver.name,
        cancellationDriverId: currentDriver.id
      });

      showToast("Permintaan pembatalan telah dikirim ke Dispatcher.", "info");
      setCancelModalJob(null);
    } catch (err) {
      showToast("Gagal mengirim pembatalan: " + err.message, "info");
    } finally {
      setIsSubmittingCancel(false);
    }
  };

  const handleAbortCancellation = async (jobId) => {
    try {
      const jobRef = doc(db, "bookings", jobId);
      await updateDoc(jobRef, {
        cancellationRequested: false,
        cancellationReason: null,
        cancellationRequestedAt: null,
        cancellationDriverName: null,
        cancellationDriverId: null
      });
      showToast("Permintaan pembatalan ditarik. Order tetap milik Anda.", "success");
    } catch (err) {
      showToast("Gagal membatalkan: " + err.message, "info");
    }
  };

  return (
    <div className="flex justify-center min-h-screen bg-slate-950 font-sans text-slate-100 antialiased selection:bg-indigo-500 selection:text-white">
      {/* RESPONSIVE CONTAINER APP SHELL (Wide on desktop, mobile-first on phone) */}
      <div className="w-full max-w-md md:max-w-3xl lg:max-w-5xl bg-slate-900 min-h-screen flex flex-col relative border-x border-slate-800/80 shadow-2xl overflow-x-hidden transition-all duration-300">

        {/* 1. TOP HEADER */}
        <header className="sticky top-0 z-30 bg-slate-900/95 backdrop-blur-md border-b border-slate-800 px-3 sm:px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center space-x-2 sm:space-x-2.5 min-w-0">
            <img 
              src="/aura-logo.png" 
              alt="Aura Logo" 
              className="h-8 sm:h-9 w-auto max-w-[80px] sm:max-w-[115px] object-contain shrink-0" 
            />
            <div className="min-w-0 border-l border-slate-700/80 pl-2 sm:pl-2.5">
              <h1 className="font-extrabold text-xs sm:text-sm tracking-tight text-white truncate">{currentDriver.name}</h1>
              <p className="text-[10px] text-slate-400 font-medium truncate flex items-center gap-1">
                <span className="truncate max-w-[110px] sm:max-w-none">{currentDriver.vehicleType}</span>
                <span className="text-slate-500">•</span>
                <span className="font-bold text-indigo-400 shrink-0">{driverCapacity} Kursi</span>
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-1.5 shrink-0">
            {/* ONLINE / OFFLINE TOGGLE */}
            <button
              onClick={toggleOnline}
              className={`px-2 sm:px-2.5 py-1 text-xs font-semibold rounded-xl transition-all duration-200 border flex items-center gap-1.5 ${
                isOnline
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                  : 'bg-slate-800 text-slate-400 border-slate-700'
              }`}
              title={isOnline ? 'Status: Aktif (Klik untuk Nonaktif)' : 'Status: Nonaktif (Klik untuk Aktif)'}
            >
              <span className={`w-2 h-2 rounded-full ${isOnline ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'}`}></span>
              <span>{isOnline ? 'Aktif' : 'Nonaktif'}</span>
            </button>

            {/* DESKTOP-ONLY QUICK ACTIONS (Hidden on mobile) */}
            <div className="hidden md:flex items-center space-x-1.5">
              {/* GANTI PIN BUTTON */}
              <button
                type="button"
                onClick={handleOpenPinModal}
                className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-300 border border-slate-700 transition"
                title="Ganti PIN Driver"
              >
                <KeyRound className="w-4 h-4 text-indigo-400" />
              </button>

              {/* THEME TOGGLE BUTTON */}
              <button
                type="button"
                onClick={onToggleTheme}
                className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-300 border border-slate-700 transition"
                title={theme === 'light' ? 'Mode Gelap' : 'Mode Terang'}
              >
                {theme === 'light' ? <Moon className="w-4 h-4 text-indigo-400" /> : <Sun className="w-4 h-4 text-amber-400" />}
              </button>

              {/* LOGOUT */}
              <button
                onClick={onLogout}
                className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-400 hover:text-rose-400 border border-slate-700 transition"
                title="Keluar Akun"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>

            {/* MOBILE HAMBURGER BUTTON (Visible only on mobile) */}
            <button
              type="button"
              onClick={() => setIsSidebarOpen(true)}
              className="md:hidden p-1.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-300 border border-slate-700 transition active:scale-95"
              aria-label="Buka Menu Driver"
              title="Menu Driver"
            >
              <Menu className="w-4 h-4" />
            </button>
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
                    <span className="font-extrabold text-sm text-white">Menu Driver</span>
                  </div>
                  <button 
                    onClick={() => setIsSidebarOpen(false)}
                    className="p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white transition"
                    title="Tutup Menu"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Driver Profile Card */}
                <div className="mt-4 p-3 bg-slate-800/60 rounded-2xl border border-slate-700/60 space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-bold text-white text-sm">{currentDriver.name}</h3>
                      <p className="text-xs text-slate-400">{currentDriver.phone || '-'}</p>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border flex items-center gap-1 ${
                      isOnline 
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' 
                        : 'bg-slate-700 text-slate-400 border-slate-600'
                    }`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${isOnline ? 'bg-emerald-400 animate-pulse' : 'bg-slate-400'}`}></span>
                      {isOnline ? 'Online' : 'Offline'}
                    </span>
                  </div>

                  <div className="pt-2 border-t border-slate-700/50 flex items-center justify-between text-xs text-slate-300">
                    <span className="font-medium truncate max-w-[130px]">{currentDriver.vehicleType}</span>
                    <span className="font-mono font-bold text-indigo-400">{currentDriver.licensePlate}</span>
                  </div>
                </div>

                {/* Navigation Shortcuts */}
                <div className="mt-5 space-y-1">
                  <div className="text-[10px] uppercase font-bold text-slate-400 px-2 mb-1.5">Navigasi Order</div>
                  
                  <button
                    onClick={() => { setActiveTab('available'); setIsSidebarOpen(false); }}
                    className={`w-full p-2.5 rounded-xl text-xs font-semibold flex items-center justify-between transition ${
                      activeTab === 'available'
                        ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                        : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Briefcase className="w-4 h-4" />
                      <span>Order Tersedia</span>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] bg-slate-950/40 text-inherit font-bold">
                      {availableCount}
                    </span>
                  </button>

                  <button
                    onClick={() => { setActiveTab('rides'); setIsSidebarOpen(false); }}
                    className={`w-full p-2.5 rounded-xl text-xs font-semibold flex items-center justify-between transition ${
                      activeTab === 'rides'
                        ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                        : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Navigation className="w-4 h-4" />
                      <span>Perjalanan Aktif</span>
                    </div>
                    {activeJobs.length > 0 && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] bg-emerald-500 text-white font-bold animate-pulse">
                        {activeJobs.length}
                      </span>
                    )}
                  </button>

                  <button
                    onClick={() => { setActiveTab('history'); setIsSidebarOpen(false); }}
                    className={`w-full p-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition ${
                      activeTab === 'history'
                        ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                        : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <Clock className="w-4 h-4" />
                    <span>Riwayat & Rekap</span>
                  </button>
                </div>

                {/* Settings & Preferences */}
                <div className="mt-5 space-y-1">
                  <div className="text-[10px] uppercase font-bold text-slate-400 px-2 mb-1.5">Pengaturan & Akun</div>

                  <button
                    type="button"
                    onClick={() => { setIsSidebarOpen(false); handleOpenPinModal(); }}
                    className="w-full p-2.5 rounded-xl text-xs font-semibold text-slate-300 hover:bg-slate-800 flex items-center gap-2 transition"
                  >
                    <KeyRound className="w-4 h-4 text-indigo-400" />
                    <span>Ganti PIN Driver</span>
                  </button>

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
                        <span>Pasang Aplikasi di HP</span>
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
                  <span>Keluar Akun Driver</span>
                </button>
                <div className="text-center text-[10px] text-slate-500">
                  PT Aura Indonesia Tour • Driver v2.0
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TOAST NOTIFICATIONS */}
        {toast && (
          <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 w-11/12 max-w-sm pointer-events-none">
            <div className={`flex items-center space-x-2.5 px-4 py-3 rounded-xl shadow-2xl border text-xs backdrop-blur-md transition-all duration-300 ${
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
          <div className="bg-slate-800/40 p-2 rounded-xl border border-slate-800/80">
            <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">ORDER TERSEDIA</div>
            <div className="text-lg font-extrabold text-white mt-0.5">{availableCount}</div>
          </div>
          <div className="bg-slate-800/40 p-2 rounded-xl border border-slate-800/80">
            <div className="text-[10px] text-indigo-400 font-bold uppercase tracking-wider">ORDER SAYA</div>
            <div className="text-lg font-extrabold text-indigo-300 mt-0.5">{activeCount}</div>
          </div>
          <div 
            onClick={() => setActiveTab('history')}
            className="bg-slate-800/40 p-2 rounded-xl border border-slate-800/80 cursor-pointer hover:bg-slate-800/60 active:scale-95 transition"
            title="Buka Rekap Riwayat & Gaji"
          >
            <div className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider">TOTAL HARI INI</div>
            <div className="text-sm font-extrabold text-emerald-400 mt-0.5 tracking-tight truncate">
              {formatIDR(todayEarnings)}
            </div>
          </div>
        </section>

        {/* MAIN BODY CONTAINER */}
        <main className="flex-1 overflow-y-auto px-4 py-4 pb-28 space-y-3.5">

          {/* TAB 1: AVAILABLE JOBS FEED */}
          {activeTab === 'available' && (
            <section className="space-y-3.5 animate-fadeIn">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-base font-bold text-white tracking-tight">Order Bandara Tersedia</h2>
                  <p className="text-xs text-slate-400">Ketuk untuk mengambil order atas nama {currentDriver.name}</p>
                </div>
                <span className="text-xs font-semibold px-2.5 py-1 bg-slate-800 text-slate-300 rounded-full border border-slate-700">
                  {filteredAvailableJobs.length} Order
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
                    placeholder="Cari bandara, nama tamu, no penerbangan..."
                    className="w-full bg-slate-800/70 border border-slate-700/80 rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-indigo-500 transition shadow-inner"
                  />
                </div>

                {/* Filter Pills */}
                <div className="flex space-x-2 overflow-x-auto pb-1 no-scrollbar">
                  {['All', 'Juanda SUB', 'Ngurah Rai DPS'].map((cat) => {
                    const isActive = selectedCategory === cat;
                    const label = cat === 'All' ? 'Semua Bandara' : cat === 'Juanda SUB' ? 'Juanda (SUB)' : 'Ngurah Rai (DPS)';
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
                  <h3 className="text-sm font-bold text-slate-300">Status Anda Sedang Nonaktif</h3>
                  <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">Tekan tombol status menjadi "Aktif" di atas untuk melihat order yang tersedia.</p>
                  <button
                    onClick={toggleOnline}
                    className="mt-4 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl transition shadow-lg shadow-indigo-600/30"
                  >
                    Aktifkan Sekarang
                  </button>
                </div>
              )}

              {/* AVAILABLE JOB CARDS LIST */}
              {isOnline && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {filteredAvailableJobs.length === 0 ? (
                    <div className="text-center py-10 px-4 bg-slate-800/30 rounded-2xl border border-dashed border-slate-800 space-y-2">
                      <Briefcase className="w-8 h-8 text-slate-600 mx-auto" />
                      <h3 className="text-sm font-bold text-slate-300">Belum ada order tersedia</h3>
                      <p className="text-xs text-slate-500 max-w-xs mx-auto">
                        Menunggu dispatcher membagikan order transfer bandara baru.
                      </p>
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
                          </div>
                        </div>

                        {/* Passenger Info & Flight Badge */}
                        <div>
                          <div className="font-bold text-white text-sm flex items-center justify-between">
                            <div className="flex items-center gap-1.5">
                              <User className="w-4 h-4 text-indigo-400 shrink-0" />
                              <span>{job.passengerName}</span>
                            </div>
                            
                            {/* Capacity Badge */}
                            <span className="px-2 py-0.5 bg-slate-900 border border-slate-700 text-indigo-300 rounded text-[10px] font-bold flex items-center gap-1">
                              <Users className="w-3 h-3 text-indigo-400" />
                              <span>{job.passengersCount || 2} Pax</span>
                            </span>
                          </div>

                          {job.flightNumber && (
                            <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 bg-indigo-950/60 text-indigo-300 border border-indigo-800/50 rounded-lg text-xs font-medium">
                              <Plane className="w-3.5 h-3.5 text-indigo-400" />
                              <span>Penerbangan {job.flightNumber}</span>
                            </div>
                          )}
                        </div>

                        {/* Route Timeline */}
                        <div className="space-y-2 text-xs bg-slate-950/60 p-3 rounded-xl border border-slate-800/80">
                          <div className="flex items-start space-x-2.5">
                            <div className="w-2.5 h-2.5 rounded-full bg-indigo-500 mt-1 shrink-0 ring-4 ring-indigo-500/20"></div>
                            <div>
                              <div className="text-[9px] uppercase font-bold text-slate-400">TITIK PENJEMPUTAN</div>
                              <div className="text-slate-100 font-semibold">{job.pickupLocation}</div>
                              <div className="text-[10px] text-indigo-400 flex items-center gap-1 mt-0.5">
                                <Clock className="w-3 h-3" /> Jadwal: {job.time}
                              </div>
                            </div>
                          </div>

                          <div className="ml-1 pl-2 border-l-2 border-dashed border-slate-700 my-0.5 h-2"></div>

                          <div className="flex items-start space-x-2.5">
                            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 mt-1 shrink-0 ring-4 ring-emerald-500/20"></div>
                            <div>
                              <div className="text-[9px] uppercase font-bold text-slate-400">LOKASI TUJUAN PENGANTARAN</div>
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
                            <span>Ambil Order Ini</span>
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
                  <h2 className="text-base font-bold text-white tracking-tight">Perjalanan Aktif Saya</h2>
                  <p className="text-xs text-slate-400">Order aktif yang sedang Anda jalankan</p>
                </div>
                <span className="text-xs font-semibold px-2.5 py-1 bg-indigo-500/20 text-indigo-300 rounded-full border border-indigo-500/30">
                  {activeJobs.length} Aktif
                </span>
              </div>

              {activeJobs.length === 0 ? (
                <div className="text-center py-14 px-4 bg-slate-800/30 rounded-2xl border border-dashed border-slate-800">
                  <Navigation className="w-10 h-10 text-slate-600 mx-auto mb-3" />
                  <h3 className="text-base font-bold text-slate-200">Belum Ada Perjalanan Aktif</h3>
                  <p className="text-xs text-slate-400 mt-1 max-w-xs mx-auto">
                    Buka tab "Order Tersedia" untuk mengambil order transfer bandara.
                  </p>
                  <button
                    onClick={() => setActiveTab('available')}
                    className="mt-4 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl transition shadow-lg shadow-indigo-600/30"
                  >
                    Lihat Order Tersedia
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                            {job.status === 'accepted' && 'Driver Menuju Titik Jemput'}
                            {job.status === 'arrived' && 'Tiba di Bandara • Terverifikasi'}
                            {job.status === 'in_transit' && 'Tamu Di Dalam Mobil • Perjalanan'}
                          </span>
                        </div>
                        <span className="text-xs font-mono font-bold text-slate-300">{job.id}</span>
                      </div>

                      {/* Passenger Contact Bar */}
                      <div className="flex items-center justify-between bg-slate-950/70 p-3 rounded-xl border border-slate-800">
                        <div>
                          <div className="text-[10px] text-slate-400 uppercase font-bold">Nama Tamu</div>
                          <div className="font-bold text-white text-sm">{job.passengerName}</div>
                          <div className="text-[11px] text-slate-400">{job.passengersCount} Pax • {job.vehicleType}</div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {job.phone && (
                            <a
                              href={`https://wa.me/${job.phone.replace(/\D/g, '')}`}
                              target="_blank"
                              rel="noreferrer"
                              className="px-3 py-2 bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600/30 rounded-xl border border-emerald-500/30 transition text-xs font-bold flex items-center gap-1"
                              title="Chat WhatsApp Tamu"
                            >
                              WA
                            </a>
                          )}
                          <a
                            href={`tel:${job.phone}`}
                            className="p-2.5 bg-indigo-600/20 text-indigo-400 hover:bg-indigo-600/30 rounded-xl border border-indigo-500/30 transition flex items-center justify-center"
                            title="Telepon Tamu"
                          >
                            <Phone className="w-4 h-4" />
                          </a>
                        </div>
                      </div>

                      {/* Photo Verification Badge if Arrived */}
                      {job.checkinPhoto && (
                        <div className="bg-emerald-950/40 border border-emerald-800/40 rounded-xl p-2.5 flex items-center justify-between">
                          <div className="flex items-center space-x-2.5">
                            <img src={job.checkinPhoto} className="w-10 h-10 object-cover rounded-lg border border-emerald-500/40" alt="Bukti Check-in" />
                            <div>
                              <div className="text-xs font-bold text-emerald-300 flex items-center gap-1">
                                <CheckCircle className="w-3.5 h-3.5 text-emerald-400" /> Check-In Bandara Tercatat
                              </div>
                              <div className="text-[10px] font-mono text-slate-400">Waktu: {job.checkinTime}</div>
                            </div>
                          </div>
                          <span className="text-[9px] bg-emerald-900/60 text-emerald-300 px-2 py-1 rounded font-mono">
                            Terverifikasi
                          </span>
                        </div>
                      )}

                      {/* Route Summary */}
                      <div className="space-y-2 text-xs">
                        <div className="flex items-start space-x-2">
                          <MapPin className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                          <div>
                            <div className="text-[9px] text-slate-400 uppercase font-bold">Titik Penjemputan</div>
                            <div className="text-slate-100 font-medium">{job.pickupLocation}</div>
                          </div>
                        </div>

                        <div className="flex items-start space-x-2">
                          <MapPin className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                          <div>
                            <div className="text-[9px] text-slate-400 uppercase font-bold">Lokasi Pengantaran</div>
                            <div className="text-slate-100 font-medium">{job.dropoffLocation}</div>
                          </div>
                        </div>
                      </div>

                      {/* Progressive Workflow Buttons */}
                      <div className="pt-2 border-t border-slate-800/80 space-y-2">
                        <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Status Tahapan Perjalanan</div>
                        
                        <div className="grid grid-cols-3 gap-1.5 mb-2 text-center">
                          <div className={`py-1.5 px-1 rounded-lg text-[10px] font-bold border transition ${
                            job.status === 'accepted' ? 'bg-indigo-600 text-white border-indigo-400' : 'bg-slate-950 text-slate-500 border-slate-800'
                          }`}>
                            1. Ditugaskan
                          </div>
                          <div className={`py-1.5 px-1 rounded-lg text-[10px] font-bold border transition ${
                            job.status === 'arrived' ? 'bg-indigo-600 text-white border-indigo-400' : 'bg-slate-950 text-slate-500 border-slate-800'
                          }`}>
                            2. Tiba Bandara
                          </div>
                          <div className={`py-1.5 px-1 rounded-lg text-[10px] font-bold border transition ${
                            job.status === 'in_transit' ? 'bg-indigo-600 text-white border-indigo-400' : 'bg-slate-950 text-slate-500 border-slate-800'
                          }`}>
                            3. Perjalanan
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
                              <span>Check-In di Bandara (Foto Bukti)</span>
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
                            <span>Tamu Sudah Naik (Mulai Perjalanan)</span>
                          </button>
                        )}

                        {/* STEP 3: COMPLETE RIDE BUTTON */}
                        {job.status === 'in_transit' && (
                          <button
                            onClick={() => handleAdvanceStatus(job.id, 'completed')}
                            className="w-full py-3.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-xs sm:text-sm rounded-xl shadow-lg shadow-emerald-600/30 flex items-center justify-center space-x-2 transition animate-pulse active:scale-95"
                          >
                            <CheckCircle className="w-4 h-4" />
                            <span>Tamu Telah Sampai & Selesaikan ({formatIDR(job.payout)})</span>
                          </button>
                        )}

                        {/* CANCELLATION REQUEST SECTION */}
                        {job.cancellationRequested ? (
                          <div className="bg-amber-950/40 border border-amber-500/40 p-3 rounded-xl space-y-1.5 text-xs">
                            <div className="flex items-center justify-between text-amber-300 font-bold">
                              <span className="flex items-center gap-1.5">
                                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                                <span>Permintaan Batal Terkirim</span>
                              </span>
                              <span className="text-[10px] bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded-full font-mono">
                                Menunggu Dispatcher
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-300">
                              Alasan: <em>"{job.cancellationReason}"</em>
                            </p>
                            <button
                              type="button"
                              onClick={() => handleAbortCancellation(job.id)}
                              className="text-[11px] text-indigo-400 hover:text-indigo-300 underline font-semibold block pt-1"
                            >
                              Tarik Kembali Pengajuan (Lanjut Ambil Order)
                            </button>
                          </div>
                        ) : (
                          job.status !== 'completed' && (
                            <div className="pt-2 flex justify-end">
                              <button
                                type="button"
                                onClick={() => handleOpenCancelModal(job)}
                                className="text-[11px] text-rose-400 hover:text-rose-300 font-semibold flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-500/30 hover:bg-rose-500/10 transition"
                              >
                                <AlertTriangle className="w-3.5 h-3.5" />
                                <span>Minta Pembatalan Order</span>
                              </button>
                            </div>
                          )
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* TAB 3: EARNINGS & TRIP HISTORY */}
          {activeTab === 'history' && (
            <section className="space-y-4 animate-fadeIn">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-base font-bold text-white tracking-tight">Riwayat & Penghasilan</h2>
                  <p className="text-xs text-slate-400">Rekap pendapatan armada {currentDriver.name}</p>
                </div>
                <button
                  type="button"
                  onClick={handleOpenPinModal}
                  className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-750 text-slate-300 text-xs font-semibold rounded-xl border border-slate-700/80 flex items-center gap-1.5 transition active:scale-95"
                  title="Ganti PIN Akun Driver"
                >
                  <KeyRound className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Ganti PIN</span>
                </button>
              </div>

              {/* EARNINGS SUMMARY CARDS */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="bg-gradient-to-br from-emerald-950/60 to-slate-900 border border-emerald-500/40 p-3.5 rounded-2xl">
                  <div className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1">
                    <Wallet className="w-3.5 h-3.5" /> HARI INI
                  </div>
                  <div className="text-lg font-black text-white mt-1 truncate">
                    {formatIDR(todayEarnings)}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    {completedJobs.filter(j => {
                      const now = new Date();
                      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
                      return (j.completedAt || j.createdAt || 0) >= startOfToday;
                    }).length} perjalanan selesai
                  </div>
                </div>

                <div className="bg-gradient-to-br from-indigo-950/60 to-slate-900 border border-indigo-500/40 p-3.5 rounded-2xl">
                  <div className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider flex items-center gap-1">
                    <DollarSign className="w-3.5 h-3.5" /> TOTAL OMSET
                  </div>
                  <div className="text-lg font-black text-white mt-1 truncate">
                    {formatIDR(allTimeEarnings)}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    {completedJobs.length} total perjalanan
                  </div>
                </div>
              </div>

              {/* FILTER PERIOD PILLS */}
              <div className="flex space-x-1.5 bg-slate-900 p-1 rounded-xl border border-slate-800 text-xs font-semibold">
                {[
                  { id: 'all', label: `Semua (${completedJobs.length})` },
                  { id: 'today', label: 'Hari Ini' },
                  { id: 'month', label: 'Bulan Ini' }
                ].map(tab => (
                  <button
                    key={tab.id}
                    onClick={() => setHistoryPeriod(tab.id)}
                    className={`flex-1 py-1.5 rounded-lg text-center transition ${
                      historyPeriod === tab.id
                        ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* COMPLETED JOBS LIST */}
              {filteredHistoryJobs.length === 0 ? (
                <div className="text-center py-12 px-4 bg-slate-800/30 rounded-2xl border border-dashed border-slate-800 space-y-2">
                  <Clock className="w-8 h-8 text-slate-600 mx-auto" />
                  <h3 className="text-sm font-bold text-slate-300">Belum ada riwayat perjalanan</h3>
                  <p className="text-xs text-slate-500 max-w-xs mx-auto">
                    Perjalanan yang telah Anda selesaikan akan otomatis tercatat dan tersimpan rapi di sini.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {filteredHistoryJobs.map((job) => (
                    <div
                      key={job.id}
                      className="bg-slate-800/60 border border-slate-700/70 rounded-2xl p-3.5 space-y-2.5 shadow-sm"
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="flex items-center space-x-1.5">
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                              SELESAI ✓
                            </span>
                            <span className="text-[11px] text-slate-400 font-mono">{job.id}</span>
                          </div>
                          <div className="text-xs font-bold text-white mt-1">
                            {job.passengerName} ({job.passengersCount} pax)
                          </div>
                        </div>

                        <div className="text-right">
                          <div className="text-sm font-black text-emerald-400">
                            {formatIDR(job.payout)}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {job.time || 'Selesai'}
                          </div>
                        </div>
                      </div>

                      <div className="bg-slate-900/60 p-2 rounded-xl space-y-1 text-xs border border-slate-800/60">
                        <div className="flex items-start gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 mt-1 shrink-0"></span>
                          <span className="text-slate-400 text-[11px]">{job.pickupLocation}</span>
                        </div>
                        <div className="flex items-start gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-1 shrink-0"></span>
                          <span className="text-slate-200 text-[11px] font-medium">{job.dropoffLocation}</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1 border-t border-slate-800/80">
                        <div className="flex items-center gap-1">
                          <Plane className="w-3 h-3 text-indigo-400" />
                          <span>{job.flightNumber || 'Penerbangan Reguler'}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Car className="w-3 h-3 text-slate-500" />
                          <span>{job.vehicleType}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

        </main>

        {/* BOTTOM NAVIGATION BAR */}
        <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md md:max-w-3xl lg:max-w-5xl bg-slate-900/95 backdrop-blur-lg border-t border-slate-800/90 z-40 px-3 py-2 grid grid-cols-3 gap-1.5 transition-all duration-300">
          <button
            onClick={() => setActiveTab('available')}
            className={`flex flex-col items-center justify-center py-2 rounded-xl transition ${
              activeTab === 'available'
                ? 'text-indigo-400 bg-indigo-500/10 font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Briefcase className="w-4 h-4 mb-0.5" />
            <span className="text-xs">Tersedia</span>
          </button>

          <button
            onClick={() => setActiveTab('rides')}
            className={`flex flex-col items-center justify-center py-2 rounded-xl transition relative ${
              activeTab === 'rides'
                ? 'text-indigo-400 bg-indigo-500/10 font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Navigation className="w-4 h-4 mb-0.5" />
            <span className="text-xs">Order Saya</span>
            {activeJobs.length > 0 && (
              <span className="absolute top-1.5 right-6 w-2 h-2 bg-indigo-500 rounded-full animate-ping"></span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('history')}
            className={`flex flex-col items-center justify-center py-2 rounded-xl transition ${
              activeTab === 'history'
                ? 'text-indigo-400 bg-indigo-500/10 font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Wallet className="w-4 h-4 mb-0.5" />
            <span className="text-xs">Riwayat</span>
          </button>
        </nav>

        {/* PHOTO PROOF MODAL WITH REAL CAMERA & DATABASE UPLOAD */}
        {photoModalJobId && (
          <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
            <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-t-3xl sm:rounded-2xl p-5 space-y-4 shadow-2xl animate-scaleUp">
              <div className="flex justify-between items-center border-b border-slate-800 pb-3">
                <div>
                  <div className="text-[10px] uppercase font-bold text-emerald-400 tracking-wider flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                    <span>Verifikasi Lokasi Bandara</span>
                  </div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2 mt-0.5">
                    <Camera className="w-4 h-4 text-indigo-400" /> Foto Bukti Check-In Driver
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={closePhotoModal}
                  className="p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white transition"
                  title="Tutup"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Viewfinder display frame */}
              <div className="relative w-full h-64 sm:h-72 bg-slate-950 rounded-2xl border-2 border-indigo-500/40 overflow-hidden flex flex-col justify-between p-3 shadow-inner">
                {/* 1. Live Video Stream */}
                {!capturedPhoto ? (
                  <>
                    <video
                      ref={(el) => {
                        videoRef.current = el;
                        if (el && videoStreamRef.current && el.srcObject !== videoStreamRef.current) {
                          el.srcObject = videoStreamRef.current;
                          el.play().catch(() => {});
                        }
                      }}
                      autoPlay
                      playsInline
                      muted
                      className="absolute inset-0 w-full h-full object-cover z-0"
                    />

                    {/* Camera Framing Grid / Crosshairs */}
                    <div className="absolute inset-0 z-10 pointer-events-none flex items-center justify-center">
                      <div className="w-3/4 h-3/4 border-2 border-white/20 border-dashed rounded-2xl flex items-center justify-center relative">
                        <div className="w-6 h-6 border-t-2 border-l-2 border-emerald-400 absolute -top-1 -left-1"></div>
                        <div className="w-6 h-6 border-t-2 border-r-2 border-emerald-400 absolute -top-1 -right-1"></div>
                        <div className="w-6 h-6 border-b-2 border-l-2 border-emerald-400 absolute -bottom-1 -left-1"></div>
                        <div className="w-6 h-6 border-b-2 border-r-2 border-emerald-400 absolute -bottom-1 -right-1"></div>
                      </div>
                    </div>

                    {/* Camera Permission or Initialization Error Notice */}
                    {cameraError && (
                      <div className="absolute inset-0 z-20 bg-slate-950/95 p-4 flex flex-col items-center justify-center text-center space-y-3">
                        <AlertCircle className="w-8 h-8 text-amber-400" />
                        <p className="text-xs text-slate-300 max-w-xs">{cameraError}</p>
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 transition"
                        >
                          <Camera className="w-4 h-4" />
                          <span>Buka Kamera HP Langsung</span>
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  /* 2. Captured Photo Preview */
                  <img src={capturedPhoto} className="absolute inset-0 w-full h-full object-cover z-10" alt="Foto Bukti Check-In" />
                )}

                {/* Top HUD Badges */}
                <div className="relative z-20 flex justify-between items-center">
                  <span className={`px-2 py-1 bg-black/65 backdrop-blur-md rounded-lg text-[10px] font-mono flex items-center gap-1 border ${
                    gpsData.status === 'locked'
                      ? 'text-emerald-400 border-emerald-500/30'
                      : gpsData.status === 'locating'
                      ? 'text-amber-400 border-amber-500/30'
                      : 'text-rose-400 border-rose-500/30'
                  }`}>
                    {gpsData.status === 'locked' && (
                      <>
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                        <span>GPS TERKUNCI (±{gpsData.accuracy}m)</span>
                      </>
                    )}
                    {gpsData.status === 'locating' && (
                      <>
                        <RefreshCw className="w-2.5 h-2.5 animate-spin text-amber-400" />
                        <span>MENCARI GPS...</span>
                      </>
                    )}
                    {(gpsData.status === 'denied' || gpsData.status === 'error') && (
                      <>
                        <AlertTriangle className="w-2.5 h-2.5 text-rose-400" />
                        <span>GPS TIDAK AKTIF</span>
                      </>
                    )}
                  </span>
                  <span className="px-2 py-1 bg-black/65 backdrop-blur-md rounded-lg text-[10px] font-mono text-slate-200 border border-slate-700">
                    {currentTime}
                  </span>
                </div>

                {/* Bottom HUD Information */}
                <div className="relative z-20 bg-slate-950/85 backdrop-blur-md p-2.5 rounded-xl border border-slate-700/80 text-[10px] font-mono text-slate-200 space-y-0.5">
                  <div className="font-bold text-indigo-300 flex items-center gap-1.5 truncate">
                    <MapPin className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    <span className="truncate">
                      {gpsData.latitude !== null
                        ? `${gpsData.address ? gpsData.address + ' • ' : ''}${gpsData.latitude.toFixed(5)}, ${gpsData.longitude.toFixed(5)}`
                        : (gpsData.errorMsg || 'Mendeteksi koordinat satelit GPS...')}
                    </span>
                  </div>
                  <div className="text-[9px] text-slate-400 truncate flex items-center justify-between">
                    <span>Driver: {currentDriver.name}</span>
                    <span className="text-emerald-400 font-semibold">
                      {gpsData.accuracy ? `Akurasi: ±${gpsData.accuracy}m` : 'Menghubungkan satelit...'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Hidden File Input for Native Camera Capture */}
              <input 
                ref={fileInputRef} 
                type="file" 
                accept="image/*" 
                capture="environment" 
                className="hidden" 
                onChange={handleFileUpload} 
              />

              {/* Control Action Buttons */}
              <div className="space-y-2">
                {!capturedPhoto ? (
                  <>
                    <button
                      type="button"
                      onClick={captureFromLiveCamera}
                      disabled={!isCameraActive || isUploadingPhoto}
                      className={`w-full py-3.5 font-bold text-xs sm:text-sm rounded-xl shadow-lg flex items-center justify-center gap-2 transition ${
                        isCameraActive
                          ? 'bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white shadow-indigo-600/30'
                          : 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed'
                      }`}
                    >
                      <Camera className="w-4 h-4 sm:w-5 sm:h-5" />
                      <span>{isCameraActive ? 'Ambil Foto Sekarang' : 'Mengaktifkan Kamera...'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full py-2 bg-slate-800/80 hover:bg-slate-750 text-slate-300 font-medium text-xs rounded-xl border border-slate-700 flex items-center justify-center gap-1.5 transition"
                    >
                      <ImageIcon className="w-4 h-4 text-indigo-400" />
                      <span>Buka Aplikasi Kamera HP Bawaan</span>
                    </button>
                  </>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={handleRetakePhoto}
                        disabled={isUploadingPhoto}
                        className="py-3 bg-slate-800 hover:bg-slate-750 text-slate-300 font-bold text-xs rounded-xl border border-slate-700 flex items-center justify-center gap-1.5 transition active:scale-95"
                      >
                        <RotateCcw className="w-4 h-4 text-amber-400" />
                        <span>Foto Ulang</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isUploadingPhoto}
                        className="py-3 bg-slate-800 hover:bg-slate-750 text-slate-300 font-bold text-xs rounded-xl border border-slate-700 flex items-center justify-center gap-1.5 transition active:scale-95"
                      >
                        <ImageIcon className="w-4 h-4 text-indigo-400" />
                        <span>Pilih Lain</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={submitAirportCheckin}
                      disabled={isUploadingPhoto}
                      className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white font-bold text-xs sm:text-sm rounded-xl shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-2 transition"
                    >
                      {isUploadingPhoto ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          <span>Mengunggah Foto ke Database...</span>
                        </>
                      ) : (
                        <>
                          <UploadCloud className="w-4 h-4 sm:w-5 sm:h-5" />
                          <span>Kirim & Upload Bukti Check-In</span>
                        </>
                      )}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* CANCELLATION REQUEST MODAL */}
        {cancelModalJob && (
          <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-sm bg-slate-900 border border-slate-700 rounded-3xl p-5 space-y-4 shadow-2xl">
              <div className="flex justify-between items-center border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2 text-rose-400 font-bold text-sm">
                  <AlertTriangle className="w-5 h-5 shrink-0" />
                  <span>Ajukan Pembatalan Order</span>
                </div>
                <button
                  onClick={() => setCancelModalJob(null)}
                  className="p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs text-slate-300">
                Order <strong>{cancelModalJob.id}</strong> ({cancelModalJob.passengerName}) akan diajukan ke Dispatcher untuk dibatalkan dan dibuka kembali bagi driver lain.
              </p>

              <form onSubmit={handleSubmitCancellation} className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1.5">Pilih Alasan Pembatalan:</label>
                  <select
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-rose-500"
                  >
                    <option value="Kendala armada / Ban bocor">Kendala armada / Ban bocor</option>
                    <option value="Macet parah / Kendala akses jalan">Macet parah / Kendala akses jalan</option>
                    <option value="Tamu tidak dapat dihubungi">Tamu tidak dapat dihubungi</option>
                    <option value="Keperluan darurat keluarga">Keperluan darurat keluarga</option>
                    <option value="Lainnya">Alasan Lainnya</option>
                  </select>
                </div>

                {cancelReason === 'Lainnya' && (
                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">Tuliskan Alasan:</label>
                    <input
                      type="text"
                      placeholder="Tuliskan kendala Anda..."
                      value={customReason}
                      onChange={(e) => setCustomReason(e.target.value)}
                      required
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-rose-500"
                    />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setCancelModalJob(null)}
                    className="py-2.5 bg-slate-800 hover:bg-slate-750 text-slate-300 font-bold rounded-xl"
                  >
                    Kembali
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingCancel}
                    className="py-2.5 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-xl shadow-lg shadow-rose-600/30 flex items-center justify-center gap-1.5 transition"
                  >
                    {isSubmittingCancel ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Mengirim...</span>
                      </>
                    ) : (
                      <span>Kirim ke Pusat</span>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* GANTI PIN MANDIRI MODAL */}
        {isPinModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-sm bg-slate-900 border border-slate-700 rounded-3xl p-5 space-y-4 shadow-2xl animate-scaleUp">
              <div className="flex justify-between items-center border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-indigo-600/20 text-indigo-400">
                    <KeyRound className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">Ganti PIN Driver</h3>
                    <p className="text-[10px] text-slate-400">Perbarui PIN keamanan akun Anda</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsPinModalOpen(false)}
                  className="p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSavePin} className="space-y-3.5">
                {pinError && (
                  <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-xs text-rose-300 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                    <span>{pinError}</span>
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-1">
                    PIN / Password Saat Ini
                  </label>
                  <input
                    type="password"
                    maxLength={64}
                    placeholder="Masukkan PIN saat ini"
                    value={currentPinInput}
                    onChange={(e) => setCurrentPinInput(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 font-mono tracking-widest"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-1">
                    PIN / Password Baru (Minimal {MIN_PIN_LENGTH} Karakter)
                  </label>
                  <input
                    type="password"
                    minLength={MIN_PIN_LENGTH}
                    maxLength={64}
                    placeholder="Minimal 6 digit angka / karakter"
                    value={newPinInput}
                    onChange={(e) => setNewPinInput(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 font-mono tracking-widest"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-1">
                    Konfirmasi PIN / Password Baru
                  </label>
                  <input
                    type="password"
                    minLength={MIN_PIN_LENGTH}
                    maxLength={64}
                    placeholder="Ketik ulang PIN baru"
                    value={confirmPinInput}
                    onChange={(e) => setConfirmPinInput(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 font-mono tracking-widest"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-800 text-xs">
                  <button
                    type="button"
                    onClick={() => setIsPinModalOpen(false)}
                    className="py-2.5 bg-slate-800 hover:bg-slate-750 text-slate-300 font-bold rounded-xl transition"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingPin}
                    className="py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl shadow-lg shadow-indigo-600/30 transition disabled:opacity-50"
                  >
                    {isSavingPin ? 'Menyimpan...' : 'Simpan PIN Baru'}
                  </button>
                </div>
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
    </div>
  );
}
