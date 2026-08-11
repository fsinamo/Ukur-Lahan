import React, { useState } from 'react';
import { MeasurementResult, AreaUnit, DistanceUnit, LandProject } from '../types';
import {
  Maximize2,
  Ruler,
  Download,
  FileText,
  RotateCcw,
  RotateCw,
  Trash2,
  PlusCircle,
  Share2,
  CheckCircle2,
  Sparkles,
  MapPin,
  Settings,
} from 'lucide-react';

interface MeasurementSummaryCardProps {
  result: MeasurementResult;
  project: LandProject;
  pointsCount: number;
  onAddGPSPoint: () => void;
  onClearAll: () => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onExportJPEG: () => void;
  onExportPDF: () => void;
  onOpenSettings: () => void;
}

export const MeasurementSummaryCard: React.FC<MeasurementSummaryCardProps> = ({
  result,
  project,
  pointsCount,
  onAddGPSPoint,
  onClearAll,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  onExportJPEG,
  onExportPDF,
  onOpenSettings,
}) => {
  const [selectedAreaUnit, setSelectedAreaUnit] = useState<AreaUnit>('m2');
  const [selectedDistUnit, setSelectedDistUnit] = useState<DistanceUnit>('m');
  const [copiedSuccess, setCopiedSuccess] = useState(false);

  const handleCopySummary = () => {
    const text = `
=== LAPORAN PENGUKURAN LAHAN ===
Proyek: ${project.title || 'Ukur Lahan'}
Pemilik: ${project.ownerName || '-'}
---------------------------------
Luas Lahan: ${result.formattedArea.m2} (${result.formattedArea.ha} / ${result.formattedArea.rante})
Keliling: ${result.formattedPerimeter.m}
Jumlah Titik: ${pointsCount} titik
Tanggal: ${project.date}
Aplikasi: Ukur Lahan PWA
    `.trim();

    navigator.clipboard.writeText(text);
    setCopiedSuccess(true);
    setTimeout(() => setCopiedSuccess(false), 2500);
  };

  return (
    <div className="bg-slate-900/95 border border-slate-800 rounded-2xl shadow-2xl p-4 md:p-5 flex flex-col gap-4 backdrop-blur-md">
      {/* Header Title & Quick Badges */}
      <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
            <Maximize2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white leading-snug">Hasil Pengukuran Lahan</h2>
            <p className="text-xs text-slate-400">Calculated via Geodesic WGS84</p>
          </div>
        </div>

        <button
          onClick={onOpenSettings}
          className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors flex items-center gap-1.5 text-xs font-medium"
        >
          <Settings className="w-4 h-4 text-emerald-400" />
          <span className="hidden sm:inline">Info & Warna</span>
        </button>
      </div>

      {/* Main Measurements Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* LUAS CARD */}
        <div className="bg-slate-950/80 border border-emerald-500/30 rounded-xl p-3.5 relative overflow-hidden flex flex-col justify-between group hover:border-emerald-500/50 transition-colors">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" /> Luas Lahan
            </span>
            <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 rounded-lg p-0.5 text-[11px]">
              {(['m2', 'ha', 'rante', 'are'] as AreaUnit[]).map((u) => (
                <button
                  key={u}
                  onClick={() => setSelectedAreaUnit(u)}
                  className={`px-1.5 py-0.5 rounded uppercase font-bold transition-colors ${
                    selectedAreaUnit === u
                      ? 'bg-emerald-600 text-white shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>

          <div className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight font-mono">
            {result.formattedArea[selectedAreaUnit]}
          </div>

          <div className="mt-2 text-xs text-slate-400 flex flex-wrap gap-x-3 gap-y-1 pt-2 border-t border-slate-800/80">
            <span>
              Ha: <strong className="text-slate-200">{result.formattedArea.ha}</strong>
            </span>
            <span>
              Rante: <strong className="text-slate-200">{result.formattedArea.rante}</strong>
            </span>
            <span>
              m²: <strong className="text-slate-200">{result.formattedArea.m2}</strong>
            </span>
          </div>
        </div>

        {/* KELILING / KELILING CARD */}
        <div className="bg-slate-950/80 border border-amber-500/30 rounded-xl p-3.5 relative overflow-hidden flex flex-col justify-between group hover:border-amber-500/50 transition-colors">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
              <Ruler className="w-3.5 h-3.5" /> Keliling (Jarak)
            </span>
            <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 rounded-lg p-0.5 text-[11px]">
              {(['m', 'km', 'ft'] as DistanceUnit[]).map((u) => (
                <button
                  key={u}
                  onClick={() => setSelectedDistUnit(u)}
                  className={`px-2 py-0.5 rounded uppercase font-bold transition-colors ${
                    selectedDistUnit === u
                      ? 'bg-amber-500 text-slate-950 shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>

          <div className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight font-mono">
            {result.formattedPerimeter[selectedDistUnit]}
          </div>

          <div className="mt-2 text-xs text-slate-400 flex items-center justify-between pt-2 border-t border-slate-800/80">
            <span>
              Total Titik Batas: <strong className="text-amber-300 font-bold">{pointsCount} Titik</strong>
            </span>
            {pointsCount < 3 && pointsCount > 0 && (
              <span className="text-amber-400/90 text-[11px] italic">
                (Minimal 3 titik untuk luas)
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Point Editing & Quick Controls */}
      <div className="flex items-center justify-between gap-2 pt-1">
        <div className="flex items-center gap-1.5">
          <button
            onClick={onAddGPSPoint}
            className="px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-emerald-900/30 transition-all flex items-center gap-1.5 active:scale-95"
          >
            <MapPin className="w-4 h-4" />
            <span>Tambah Titik GPS</span>
          </button>

          <button
            onClick={onUndo}
            disabled={!canUndo}
            title="Urungkan (Undo)"
            className="p-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-slate-200 rounded-xl text-xs font-semibold transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            onClick={onRedo}
            disabled={!canRedo}
            title="Ulangi (Redo)"
            className="p-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-slate-200 rounded-xl text-xs font-semibold transition-colors"
          >
            <RotateCw className="w-4 h-4" />
          </button>
        </div>

        <button
          onClick={onClearAll}
          disabled={pointsCount === 0}
          className="px-3 py-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 rounded-xl text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center gap-1.5"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Reset</span>
        </button>
      </div>

      {/* DOWNLOAD & EXPORT BUTTONS (PRIMARY REQUEST) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-slate-800/80">
        <button
          onClick={onExportJPEG}
          disabled={pointsCount === 0}
          className="w-full py-2.5 px-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold rounded-xl shadow-lg shadow-emerald-950/50 transition-all flex items-center justify-center gap-2 active:scale-98"
        >
          <Download className="w-4 h-4" />
          <span>Download JPEG</span>
        </button>

        <button
          onClick={onExportPDF}
          disabled={pointsCount === 0}
          className="w-full py-2.5 px-3 bg-gradient-to-r from-sky-600 to-blue-600 hover:from-sky-500 hover:to-blue-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold rounded-xl shadow-lg shadow-sky-950/50 transition-all flex items-center justify-center gap-2 active:scale-98"
        >
          <FileText className="w-4 h-4" />
          <span>Download PDF</span>
        </button>

        <button
          onClick={handleCopySummary}
          disabled={pointsCount === 0}
          className="w-full py-2.5 px-3 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2"
        >
          {copiedSuccess ? (
            <>
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span className="text-emerald-400">Tersalin!</span>
            </>
          ) : (
            <>
              <Share2 className="w-4 h-4" />
              <span>Salin Ringkasan</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
