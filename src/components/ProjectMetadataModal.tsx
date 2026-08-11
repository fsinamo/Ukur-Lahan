import React, { useState } from 'react';
import { LandProject, BoundaryPoint } from '../types';
import {
  X,
  Check,
  Palette,
  FileSpreadsheet,
  Upload,
  Download,
  Info,
  Building,
  User,
  MapPin,
  Calendar,
  FileText,
} from 'lucide-react';

interface ProjectMetadataModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: LandProject;
  onUpdateProject: (updated: Partial<LandProject>) => void;
  onImportPoints: (points: BoundaryPoint[]) => void;
}

export const ProjectMetadataModal: React.FC<ProjectMetadataModalProps> = ({
  isOpen,
  onClose,
  project,
  onUpdateProject,
  onImportPoints,
}) => {
  if (!isOpen) return null;

  const [title, setTitle] = useState(project.title);
  const [ownerName, setOwnerName] = useState(project.ownerName);
  const [locationAddress, setLocationAddress] = useState(project.locationAddress);
  const [notes, setNotes] = useState(project.notes);
  const [date, setDate] = useState(project.date);
  const [strokeColor, setStrokeColor] = useState(project.strokeColor);
  const [fillColor, setFillColor] = useState(project.fillColor);
  const [fillOpacity, setFillOpacity] = useState(project.fillOpacity);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProject({
      title,
      ownerName,
      locationAddress,
      notes,
      date,
      strokeColor,
      fillColor,
      fillOpacity,
    });
    onClose();
  };

  // Export GeoJSON
  const handleExportGeoJSON = () => {
    if (project.points.length === 0) {
      alert('Tidak ada titik untuk diekspor.');
      return;
    }

    const coords = project.points.map((p) => [p.lng, p.lat]);
    if (coords.length >= 3) {
      coords.push([project.points[0].lng, project.points[0].lat]);
    }

    const geojson = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: {
            title: project.title,
            owner: project.ownerName,
            address: project.locationAddress,
            notes: project.notes,
            date: project.date,
          },
          geometry:
            project.points.length >= 3
              ? { type: 'Polygon', coordinates: [coords] }
              : { type: 'LineString', coordinates: coords },
        },
      ],
    };

    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(geojson, null, 2));
    const link = document.createElement('a');
    link.href = dataStr;
    link.download = `${project.title || 'Ukur_Lahan'}.geojson`;
    link.click();
  };

  // Import GeoJSON or CSV
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        if (file.name.endsWith('.geojson') || file.name.endsWith('.json')) {
          const parsed = JSON.parse(text);
          let extractedCoords: number[][] = [];

          if (parsed.type === 'FeatureCollection' && parsed.features?.[0]) {
            const geom = parsed.features[0].geometry;
            if (geom.type === 'Polygon') extractedCoords = geom.coordinates[0];
            else if (geom.type === 'LineString') extractedCoords = geom.coordinates;
          } else if (parsed.type === 'Polygon') {
            extractedCoords = parsed.coordinates[0];
          }

          if (extractedCoords.length > 0) {
            // Remove trailing duplicate point if closed
            if (
              extractedCoords.length > 3 &&
              extractedCoords[0][0] === extractedCoords[extractedCoords.length - 1][0] &&
              extractedCoords[0][1] === extractedCoords[extractedCoords.length - 1][1]
            ) {
              extractedCoords.pop();
            }

            const importedPts: BoundaryPoint[] = extractedCoords.map((c, idx) => ({
              id: 'imp_' + idx + '_' + Date.now(),
              lng: c[0],
              lat: c[1],
            }));

            onImportPoints(importedPts);
            alert(`Berhasil mengimpor ${importedPts.length} titik kordinat!`);
            onClose();
          }
        }
      } catch (err) {
        alert('Gagal membaca file: ' + err);
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="fixed inset-0 z-[2000] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col my-auto animate-fadeIn">
        {/* Header */}
        <div className="px-5 py-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Info className="w-5 h-5 text-emerald-400" />
            <h3 className="text-base font-bold text-white">Informasi Lahan & Tampilan Peta</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSave} className="p-5 flex flex-col gap-4 text-xs">
          {/* Title */}
          <div>
            <label className="text-slate-300 font-semibold mb-1 flex items-center gap-1.5">
              <Building className="w-3.5 h-3.5 text-emerald-400" />
              <span>Nama Lahan / Proyek</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Kebun Sawit Blok B, Tanah Kavling Perumahan"
              className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {/* Owner & Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-slate-300 font-semibold mb-1 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-emerald-400" />
                <span>Pemilik / Pengelola</span>
              </label>
              <input
                type="text"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="e.g. Bpk. Hendra / PT. Agro"
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="text-slate-300 font-semibold mb-1 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                <span>Tanggal Pengukuran</span>
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* Location Address */}
          <div>
            <label className="text-slate-300 font-semibold mb-1 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-emerald-400" />
              <span>Alamat / Lokasi Lahan</span>
            </label>
            <input
              type="text"
              value={locationAddress}
              onChange={(e) => setLocationAddress(e.target.value)}
              placeholder="e.g. Desa Sukajaya, Kec. Lembang, Bandung Barat"
              className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {/* Notes */}
          <div>
            <label className="text-slate-300 font-semibold mb-1 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-emerald-400" />
              <span>Catatan Lapangan</span>
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Catatan jenis tanah, patok batas fisik, atau keterangan lain..."
              className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
            />
          </div>

          {/* Color Styling */}
          <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 flex flex-col gap-3">
            <span className="font-semibold text-slate-200 flex items-center gap-1.5">
              <Palette className="w-4 h-4 text-emerald-400" />
              <span>Warna Polygon & Batas Lahan</span>
            </span>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-slate-400 block mb-1">Garis Batas</label>
                <input
                  type="color"
                  value={strokeColor}
                  onChange={(e) => setStrokeColor(e.target.value)}
                  className="w-full h-8 rounded-lg cursor-pointer bg-slate-900 border border-slate-700 p-1"
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-1">Isi Polygon</label>
                <input
                  type="color"
                  value={fillColor}
                  onChange={(e) => setFillColor(e.target.value)}
                  className="w-full h-8 rounded-lg cursor-pointer bg-slate-900 border border-slate-700 p-1"
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-slate-400 mb-1">
                <span>Transparansi Isian:</span>
                <span className="font-mono">{Math.round(fillOpacity * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.05"
                max="0.8"
                step="0.05"
                value={fillOpacity}
                onChange={(e) => setFillOpacity(parseFloat(e.target.value))}
                className="w-full accent-emerald-500"
              />
            </div>
          </div>

          {/* GeoJSON Import/Export Tools */}
          <div className="flex items-center justify-between pt-2 border-t border-slate-800">
            <label className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl font-semibold cursor-pointer flex items-center gap-1.5 transition-colors">
              <Upload className="w-3.5 h-3.5 text-emerald-400" />
              <span>Impor GeoJSON</span>
              <input
                type="file"
                accept=".geojson,.json"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>

            <button
              type="button"
              onClick={handleExportGeoJSON}
              className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl font-semibold flex items-center gap-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-amber-400" />
              <span>Ekspor GeoJSON</span>
            </button>
          </div>

          {/* Footer Submit */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-slate-400 hover:text-white font-medium"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold shadow-lg shadow-emerald-950/50 flex items-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              <span>Simpan Perubahan</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
