import React, { useState } from 'react';
import { BoundaryPoint, SegmentInfo } from '../types';
import { toDMS } from '../utils/geoMath';
import {
  Trash2,
  MoveUp,
  MoveDown,
  Edit2,
  Check,
  X,
  Plus,
  MapPin,
  List,
  Navigation,
} from 'lucide-react';

interface PointListTableProps {
  points: BoundaryPoint[];
  segments: SegmentInfo[];
  activePointId: string | null;
  onSelectPoint: (id: string | null) => void;
  onUpdatePoint: (id: string, lat: number, lng: number) => void;
  onDeletePoint: (id: string) => void;
  onMovePoint: (index: number, direction: 'up' | 'down') => void;
  onAddManualPoint: (lat: number, lng: number) => void;
}

export const PointListTable: React.FC<PointListTableProps> = ({
  points,
  segments,
  activePointId,
  onSelectPoint,
  onUpdatePoint,
  onDeletePoint,
  onMovePoint,
  onAddManualPoint,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLat, setEditLat] = useState<string>('');
  const [editLng, setEditLng] = useState<string>('');

  const [showManualForm, setShowManualForm] = useState(false);
  const [manualLat, setManualLat] = useState('');
  const [manualLng, setManualLng] = useState('');

  const startEdit = (pt: BoundaryPoint) => {
    setEditingId(pt.id);
    setEditLat(pt.lat.toString());
    setEditLng(pt.lng.toString());
  };

  const saveEdit = (id: string) => {
    const latNum = parseFloat(editLat);
    const lngNum = parseFloat(editLng);
    if (!isNaN(latNum) && !isNaN(lngNum)) {
      onUpdatePoint(id, latNum, lngNum);
    }
    setEditingId(null);
  };

  const handleManualAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const lat = parseFloat(manualLat);
    const lng = parseFloat(manualLng);
    if (!isNaN(lat) && !isNaN(lng)) {
      onAddManualPoint(lat, lng);
      setManualLat('');
      setManualLng('');
      setShowManualForm(false);
    } else {
      alert('Masukkan kordinat angka latitude & longitude yang valid.');
    }
  };

  return (
    <div className="bg-slate-900/95 border border-slate-800 rounded-2xl shadow-2xl p-4 flex flex-col gap-3 backdrop-blur-md overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800/80 pb-2.5">
        <div className="flex items-center gap-2">
          <List className="w-4 h-4 text-emerald-400" />
          <h3 className="text-sm font-bold text-white">Daftar Titik Batas ({points.length})</h3>
        </div>

        <button
          onClick={() => setShowManualForm(!showManualForm)}
          className="px-2.5 py-1 bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 border border-emerald-500/30 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Input Manual</span>
        </button>
      </div>

      {/* Manual Input Form Modal/Section */}
      {showManualForm && (
        <form
          onSubmit={handleManualAddSubmit}
          className="bg-slate-950 p-3 rounded-xl border border-slate-800 flex flex-col gap-2.5 animate-fadeIn"
        >
          <div className="text-xs font-semibold text-emerald-400 flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5" />
            <span>Tambah Koordinat Lat/Lng Manual</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] text-slate-400 uppercase font-semibold block mb-1">
                Latitude (e.g. -6.175)
              </label>
              <input
                type="number"
                step="any"
                required
                value={manualLat}
                onChange={(e) => setManualLat(e.target.value)}
                placeholder="-6.200000"
                className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:ring-1 focus:ring-emerald-500 font-mono"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-400 uppercase font-semibold block mb-1">
                Longitude (e.g. 106.827)
              </label>
              <input
                type="number"
                step="any"
                required
                value={manualLng}
                onChange={(e) => setManualLng(e.target.value)}
                placeholder="106.816666"
                className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:ring-1 focus:ring-emerald-500 font-mono"
              />
            </div>
          </div>
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowManualForm(false)}
              className="px-2.5 py-1 text-xs text-slate-400 hover:text-white"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold shadow"
            >
              Tambahkan
            </button>
          </div>
        </form>
      )}

      {/* Points Table / List */}
      {points.length === 0 ? (
        <div className="py-8 text-center text-slate-500 text-xs flex flex-col items-center justify-center gap-2">
          <MapPin className="w-8 h-8 text-slate-700 animate-bounce" />
          <p>Belum ada titik batas. Klik pada peta untuk mulai mengukur lahan.</p>
        </div>
      ) : (
        <div className="max-h-64 overflow-y-auto pr-1 flex flex-col gap-1.5">
          {points.map((pt, idx) => {
            const isSelected = pt.id === activePointId;
            const isEditing = pt.id === editingId;
            const segment = segments.find((s) => s.fromIndex === idx);

            return (
              <div
                key={pt.id}
                onClick={() => onSelectPoint(pt.id)}
                className={`p-2.5 rounded-xl border text-xs transition-all cursor-pointer flex flex-col gap-1.5 ${
                  isSelected
                    ? 'bg-emerald-950/40 border-emerald-500/60 shadow-lg'
                    : 'bg-slate-950/60 border-slate-800/80 hover:bg-slate-800/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-emerald-600 text-white font-bold text-[11px] flex items-center justify-center shrink-0 shadow">
                      {idx + 1}
                    </span>
                    <span className="font-semibold text-slate-200">Titik-{idx + 1}</span>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onMovePoint(idx, 'up');
                      }}
                      disabled={idx === 0}
                      title="Geser ke atas"
                      className="p-1 hover:bg-slate-800 disabled:opacity-20 rounded text-slate-400 hover:text-white"
                    >
                      <MoveUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onMovePoint(idx, 'down');
                      }}
                      disabled={idx === points.length - 1}
                      title="Geser ke bawah"
                      className="p-1 hover:bg-slate-800 disabled:opacity-20 rounded text-slate-400 hover:text-white"
                    >
                      <MoveDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        isEditing ? saveEdit(pt.id) : startEdit(pt);
                      }}
                      title="Edit kordinat"
                      className="p-1 hover:bg-slate-800 rounded text-amber-400"
                    >
                      {isEditing ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Edit2 className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeletePoint(pt.id);
                      }}
                      title="Hapus titik"
                      className="p-1 hover:bg-rose-500/20 rounded text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Coordinates View / Edit */}
                {isEditing ? (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="grid grid-cols-2 gap-1.5 pt-1"
                  >
                    <input
                      type="number"
                      step="any"
                      value={editLat}
                      onChange={(e) => setEditLat(e.target.value)}
                      className="px-2 py-1 bg-slate-900 border border-slate-700 rounded text-xs text-white font-mono"
                    />
                    <input
                      type="number"
                      step="any"
                      value={editLng}
                      onChange={(e) => setEditLng(e.target.value)}
                      className="px-2 py-1 bg-slate-900 border border-slate-700 rounded text-xs text-white font-mono"
                    />
                  </div>
                ) : (
                  <div className="flex flex-col gap-0.5 text-[11px] font-mono text-slate-400 pl-8">
                    <div className="flex justify-between items-center">
                      <span>Lat: {pt.lat.toFixed(7)}</span>
                      <span>Lng: {pt.lng.toFixed(7)}</span>
                    </div>
                    <div className="text-[10px] text-slate-500">
                      {toDMS(pt.lat, true)}, {toDMS(pt.lng, false)}
                    </div>
                  </div>
                )}

                {/* Segment distance to next point */}
                {segment && (
                  <div className="pt-1 mt-0.5 border-t border-slate-800/60 flex items-center justify-between text-[11px] text-amber-400/90 pl-8 font-mono">
                    <span>Jarak ke T-{segment.toIndex + 1}:</span>
                    <span className="font-bold">{segment.distanceMeters.toFixed(2)} m</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
