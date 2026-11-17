import React from 'react';
import { X, Share, PlusSquare, Smartphone, CheckCircle } from 'lucide-react';

export default function PWAInstallModal({ isOpen, onClose }) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fadeIn">
      <div className="w-full max-w-sm bg-slate-900 border border-slate-700 rounded-t-3xl sm:rounded-3xl p-5 space-y-4 shadow-2xl animate-scaleUp">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center space-x-2.5">
            <img src="/pwa-192x192.png" alt="Aura Logo" className="w-8 h-8 rounded-xl object-contain bg-slate-950 p-0.5 border border-slate-700" />
            <div>
              <h3 className="font-bold text-sm text-white">Pasang Aplikasi di HP</h3>
              <p className="text-[10px] text-emerald-400 font-semibold">Petunjuk iPhone / Safari</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Steps */}
        <div className="space-y-3 text-xs text-slate-300">
          <p className="text-slate-400 text-[11px] leading-relaxed">
            Pasang <strong>Aura Driver</strong> ke layar utama iPhone/iPad Anda agar dapat dibuka seperti aplikasi native tanpa bilah browser:
          </p>

          <div className="space-y-2.5">
            <div className="flex items-start gap-3 p-2.5 bg-slate-950/70 rounded-xl border border-slate-800">
              <div className="p-2 rounded-lg bg-indigo-600/20 text-indigo-400 shrink-0">
                <Share className="w-4 h-4" />
              </div>
              <div>
                <div className="font-bold text-white text-[11px]">1. Ketuk Tombol "Bagikan"</div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  Ketuk ikon kotak berpanah ke atas (<Share className="w-3 h-3 inline text-indigo-400" />) di bilah bawah Safari.
                </div>
              </div>
            </div>

            <div className="flex items-start gap-3 p-2.5 bg-slate-950/70 rounded-xl border border-slate-800">
              <div className="p-2 rounded-lg bg-indigo-600/20 text-indigo-400 shrink-0">
                <PlusSquare className="w-4 h-4" />
              </div>
              <div>
                <div className="font-bold text-white text-[11px]">2. Pilih "Tambah ke Layar Utama"</div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  Gulir ke bawah pada menu, lalu pilih opsi <strong>"Add to Home Screen"</strong> (➕).
                </div>
              </div>
            </div>

            <div className="flex items-start gap-3 p-2.5 bg-slate-950/70 rounded-xl border border-slate-800">
              <div className="p-2 rounded-lg bg-emerald-600/20 text-emerald-400 shrink-0">
                <Smartphone className="w-4 h-4" />
              </div>
              <div>
                <div className="font-bold text-white text-[11px]">3. Ketuk "Tambah" (Add)</div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  Ikon PT Aura Indonesia Tour akan langsung muncul di layar utama HP Anda!
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Button */}
        <div className="pt-2">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-indigo-600/30 transition"
          >
            Mengerti, Saya Akan Pasang
          </button>
        </div>
      </div>
    </div>
  );
}
