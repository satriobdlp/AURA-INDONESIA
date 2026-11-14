// CSV Export Helper with UTF-8 BOM for 100% Microsoft Excel compatibility

const escapeCsvField = (field) => {
  if (field === null || field === undefined) return '""';
  const str = String(field);
  // If field contains quote, comma, or newline, escape quotes with "" and wrap in ""
  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return `"${str}"`;
};

const triggerDownload = (csvContent, fileName) => {
  // \uFEFF ensures Excel recognizes UTF-8 properly in all Windows locales
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', fileName);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

const formatDate = (timestamp) => {
  if (!timestamp) return '-';
  try {
    const d = new Date(timestamp);
    if (isNaN(d.getTime())) return String(timestamp);
    return d.toLocaleString('id-ID', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return String(timestamp);
  }
};

const translateStatus = (status) => {
  switch (status) {
    case 'available': return 'Belum Diambil (Tersedia)';
    case 'claimed': return 'Diambil Driver';
    case 'arrived': return 'Tiba di Bandara';
    case 'in_transit': return 'Dalam Perjalanan';
    case 'completed': return 'Selesai';
    case 'cancelled': return 'Dibatalkan';
    default: return status || '-';
  }
};

/**
 * Export Booking list to CSV
 */
export const exportBookingsToCSV = (jobs = [], customPrefix = 'Semua') => {
  const headers = [
    'No. Order',
    'Tanggal Order',
    'Status Perjalanan',
    'Nama Tamu',
    'No. HP / WA Tamu',
    'Bandara',
    'No. Penerbangan',
    'Status Penerbangan',
    'Lokasi Jemput',
    'Lokasi Tujuan',
    'Kategori Kendaraan',
    'Jumlah Pax',
    'Jumlah Koper',
    'Tarif / Payout (Rp)',
    'Driver Bertugas',
    'Kontak Driver',
    'Plat Nomor Armada',
    'Waktu Klaim Order',
    'Waktu Tiba Bandara',
    'Status Minta Batal',
    'Alasan Batal',
    'Catatan Khusus'
  ];

  const rows = jobs.map((job) => [
    job.id || '',
    formatDate(job.createdAt),
    translateStatus(job.status),
    job.passengerName || '',
    job.phone || '',
    job.category || '',
    job.flightNumber || '',
    job.flightStatus || '',
    job.pickupLocation || '',
    job.dropoffLocation || '',
    job.vehicleType || '',
    job.passengersCount || 1,
    job.luggageCount || 0,
    job.payout || 0,
    job.assignedDriverName || 'Belum Ada',
    job.assignedDriverPhone || '-',
    job.assignedVehicle || '-',
    formatDate(job.claimedAt),
    formatDate(job.arrivedAt),
    job.cancellationRequested ? 'YA (Menunggu Dispatch)' : 'TIDAK',
    job.cancellationReason || '-',
    job.notes || '-'
  ]);

  const csvContent = [
    headers.map(escapeCsvField).join(','),
    ...rows.map(row => row.map(escapeCsvField).join(','))
  ].join('\r\n');

  const dateStr = new Date().toISOString().slice(0, 10);
  triggerDownload(csvContent, `Laporan_Order_Aura_${customPrefix}_${dateStr}.csv`);
};

/**
 * Export Driver Fleet roster to CSV
 */
export const exportDriversToCSV = (drivers = []) => {
  const headers = [
    'ID Driver',
    'Nama Lengkap',
    'No. WhatsApp / HP',
    'Tipe Kendaraan',
    'Kapasitas Kursi',
    'Plat Nomor Polisi',
    'Status Driver',
    'PIN Akun',
    'Tanggal Terdaftar'
  ];

  const rows = drivers.map((d) => [
    d.id || '',
    d.name || '',
    d.phone || '',
    d.vehicleType || '',
    `${d.capacity || '-'} Kursi`,
    d.licensePlate || '',
    d.isActive !== false ? 'Aktif' : 'Nonaktif',
    d.pin || '',
    formatDate(d.createdAt)
  ]);

  const csvContent = [
    headers.map(escapeCsvField).join(','),
    ...rows.map(row => row.map(escapeCsvField).join(','))
  ].join('\r\n');

  const dateStr = new Date().toISOString().slice(0, 10);
  triggerDownload(csvContent, `Daftar_Armada_Driver_Aura_${dateStr}.csv`);
};
