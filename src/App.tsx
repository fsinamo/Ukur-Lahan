import React, { useState, useMemo, useCallback, useEffect } from 'react';
import {
  LandProject,
  BoundaryPoint,
  MapTileProvider,
} from './types';
import { calculateMeasurements } from './utils/geoMath';
import { downloadAsJPEG, generatePDFReport } from './utils/exportReport';

import { MapContainer } from './components/MapContainer';
import { MeasurementSummaryCard } from './components/MeasurementSummaryCard';
import { PointListTable } from './components/PointListTable';
import { ProjectMetadataModal } from './components/ProjectMetadataModal';
import { PWAInstallPrompt } from './components/PWAInstallPrompt';

import {
  Compass,
  MapPin,
  Layers,
  Settings,
  Download,
  FileText,
  RotateCcw,
  Sparkles,
  Maximize2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

const INITIAL_PROJECT: LandProject = {
  id: 'proj_default',
  title: 'Pengukuran Lahan Utama',
  ownerName: '',
  locationAddress: '',
  notes: '',
  date: new Date().toISOString().split('T')[0],
  points: [
    // Sample starting points near Monas Jakarta for instant playability
    { id: 'p1', lat: -6.175392, lng: 106.827153 },
    { id: 'p2', lat: -6.175392, lng: 106.829153 },
    { id: 'p3', lat: -6.177392, lng: 106.829153 },
    { id: 'p4', lat: -6.177392, lng: 106.827153 },
  ],
  strokeColor: '#f59e0b', // Amber 500
  fillColor: '#10b981', // Emerald 500
  fillOpacity: 0.35,
  strokeWidth: 3,
  areaUnit: 'm2',
  distanceUnit: 'm',
};

export default function App() {
  const [project, setProject] = useState<LandProject>(() => {
    const saved = localStorage.getItem('ukur_lahan_project');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return INITIAL_PROJECT;
      }
    }
    return INITIAL_PROJECT;
  });

  // History stack for Undo / Redo
  const [history, setHistory] = useState<BoundaryPoint[][]>([project.points]);
  const [historyIndex, setHistoryIndex] = useState(0);

  const [selectedTile, setSelectedTile] = useState<MapTileProvider>('google-hybrid');
  const [activePointId, setActivePointId] = useState<string | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [mobilePanelOpen, setMobilePanelOpen] = useState(true);

  // Save to localStorage
  useEffect(() => {
    localStorage.setItem('ukur_lahan_project', JSON.stringify(project));
  }, [project]);

  // Update Points with History tracking
  const updatePointsWithHistory = useCallback(
    (newPoints: BoundaryPoint[]) => {
      setProject((prev) => ({ ...prev, points: newPoints }));

      // Truncate future history if undoing and editing
      const nextHistory = history.slice(0, historyIndex + 1);
      setHistory([...nextHistory, newPoints]);
      setHistoryIndex(nextHistory.length);
    },
    [history, historyIndex]
  );

  // Undo / Redo
  const handleUndo = () => {
    if (historyIndex > 0) {
      const prevPoints = history[historyIndex - 1];
      setHistoryIndex(historyIndex - 1);
      setProject((prev) => ({ ...prev, points: prevPoints }));
    }
  };

  const handleRedo = () => {
    if (historyIndex < history.length - 1) {
      const nextPoints = history[historyIndex + 1];
      setHistoryIndex(historyIndex + 1);
      setProject((prev) => ({ ...prev, points: nextPoints }));
    }
  };

  // Add Point via GPS
  const handleAddGPSPoint = () => {
    if (!navigator.geolocation) {
      alert('Perangkat Anda tidak mendukung lokasi GPS.');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const newPoint: BoundaryPoint = {
          id: 'pt_gps_' + Date.now(),
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        updatePointsWithHistory([...project.points, newPoint]);
        setActivePointId(newPoint.id);
      },
      (err) => {
        alert('Gagal mengambil lokasi GPS: ' + err.message);
      },
      { enableHighAccuracy: true }
    );
  };

  // Point CRUD actions
  const handleUpdateSinglePoint = (id: string, lat: number, lng: number) => {
    const updated = project.points.map((p) => (p.id === id ? { ...p, lat, lng } : p));
    updatePointsWithHistory(updated);
  };

  const handleDeletePoint = (id: string) => {
    const updated = project.points.filter((p) => p.id !== id);
    updatePointsWithHistory(updated);
    if (activePointId === id) setActivePointId(null);
  };

  const handleMovePoint = (index: number, direction: 'up' | 'down') => {
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= project.points.length) return;

    const newPts = [...project.points];
    const temp = newPts[index];
    newPts[index] = newPts[targetIdx];
    newPts[targetIdx] = temp;

    updatePointsWithHistory(newPts);
  };

  const handleAddManualPoint = (lat: number, lng: number) => {
    const newPt: BoundaryPoint = {
      id: 'pt_man_' + Date.now(),
      lat,
      lng,
    };
    updatePointsWithHistory([...project.points, newPt]);
    setActivePointId(newPt.id);
  };

  const handleClearAllPoints = () => {
    if (confirm('Apakah Anda yakin ingin menghapus semua titik pengukuran?')) {
      updatePointsWithHistory([]);
      setActivePointId(null);
    }
  };

  // Calculate live measurement results
  const measurementResult = useMemo(() => {
    return calculateMeasurements(project.points);
  }, [project.points]);

  // Handle JPEG & PDF exports
  const handleExportJPEG = async () => {
    try {
      await downloadAsJPEG(
        'app-container-view',
        `${project.title || 'Ukur-Lahan'}_Peta_Pengukuran.jpg`
      );
    } catch (err) {
      alert('Gagal mengunduh gambar JPEG: ' + err);
    }
  };

  const handleExportPDF = async () => {
    try {
      await generatePDFReport(project, measurementResult, 'map-capture-container');
    } catch (err) {
      alert('Gagal membuat dokumen PDF: ' + err);
    }
  };

  const handleUpdateProjectPartial = (updatedProps: Partial<LandProject>) => {
    setProject((prev) => ({ ...prev, ...updatedProps }));
  };

  const handleImportPoints = (importedPoints: BoundaryPoint[]) => {
    updatePointsWithHistory(importedPoints);
  };

  return (
    <div
      id="app-container-view"
      className="w-screen h-screen flex flex-col bg-slate-950 text-slate-100 font-sans overflow-hidden select-none"
    >
      {/* APP NAVBAR */}
      <header className="h-14 bg-slate-900 border-b border-slate-800/80 px-4 flex items-center justify-between shrink-0 z-50">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white shadow-lg shadow-emerald-950/50">
            <Compass className="w-5 h-5 animate-pulse" />
          </div>

          <div>
            <h1 className="text-sm font-extrabold text-white tracking-tight flex items-center gap-1.5">
              <span>UKUR LAHAN</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-mono font-bold uppercase">
                PWA
              </span>
            </h1>
            <p className="text-[11px] text-slate-400 line-clamp-1">
              {project.title || 'Pengukur Luas & Jarak Lahan Satelit'}
            </p>
          </div>
        </div>

        {/* Top Navbar Actions */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsSettingsOpen(true)}
            className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition-colors flex items-center gap-1.5"
          >
            <Settings className="w-4 h-4 text-emerald-400" />
            <span className="hidden sm:inline">Pengaturan & Proyek</span>
          </button>

          <button
            onClick={handleExportJPEG}
            disabled={project.points.length === 0}
            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-xs font-bold text-white shadow-lg shadow-emerald-950/50 transition-all flex items-center gap-1.5"
          >
            <Download className="w-4 h-4" />
            <span className="hidden md:inline">Export JPEG</span>
          </button>

          <button
            onClick={handleExportPDF}
            disabled={project.points.length === 0}
            className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-xs font-bold text-white shadow-lg shadow-sky-950/50 transition-all flex items-center gap-1.5"
          >
            <FileText className="w-4 h-4" />
            <span className="hidden md:inline">Export PDF</span>
          </button>
        </div>
      </header>

      {/* MAIN WORKSPACE split into Map & Right Panel */}
      <div className="flex-1 relative flex flex-col md:flex-row overflow-hidden">
        {/* INTERACTIVE MAP CONTAINER */}
        <div className="flex-1 h-full relative z-0">
          <MapContainer
            points={project.points}
            onPointsChange={updatePointsWithHistory}
            selectedTile={selectedTile}
            onTileChange={setSelectedTile}
            strokeColor={project.strokeColor}
            fillColor={project.fillColor}
            fillOpacity={project.fillOpacity}
            strokeWidth={project.strokeWidth}
            activePointId={activePointId}
            onSelectPoint={setActivePointId}
          />
        </div>

        {/* SIDEBAR PANEL (Desktop side / Mobile bottom sheet) */}
        <div
          className={`w-full md:w-96 lg:w-[420px] bg-slate-950/90 border-t md:border-t-0 md:border-l border-slate-800/80 z-20 flex flex-col transition-all duration-300 ${
            mobilePanelOpen
              ? 'max-h-[60vh] md:max-h-none h-auto md:h-full'
              : 'max-h-12 md:max-h-none h-12 md:h-full'
          }`}
        >
          {/* Mobile Panel Toggle Bar */}
          <div
            onClick={() => setMobilePanelOpen(!mobilePanelOpen)}
            className="md:hidden h-10 bg-slate-900 border-b border-slate-800 px-4 flex items-center justify-between cursor-pointer select-none"
          >
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-400">
              <Maximize2 className="w-4 h-4" />
              <span>Rincian Luas ({measurementResult.formattedArea.m2})</span>
            </div>
            {mobilePanelOpen ? (
              <ChevronDown className="w-5 h-5 text-slate-400" />
            ) : (
              <ChevronUp className="w-5 h-5 text-slate-400" />
            )}
          </div>

          {/* Scrollable Content inside sidebar */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
            {/* Measurement Summary Card */}
            <MeasurementSummaryCard
              result={measurementResult}
              project={project}
              pointsCount={project.points.length}
              onAddGPSPoint={handleAddGPSPoint}
              onClearAll={handleClearAllPoints}
              onUndo={handleUndo}
              onRedo={handleRedo}
              canUndo={historyIndex > 0}
              canRedo={historyIndex < history.length - 1}
              onExportJPEG={handleExportJPEG}
              onExportPDF={handleExportPDF}
              onOpenSettings={() => setIsSettingsOpen(true)}
            />

            {/* Boundary Points List Table */}
            <PointListTable
              points={project.points}
              segments={measurementResult.segments}
              activePointId={activePointId}
              onSelectPoint={setActivePointId}
              onUpdatePoint={handleUpdateSinglePoint}
              onDeletePoint={handleDeletePoint}
              onMovePoint={handleMovePoint}
              onAddManualPoint={handleAddManualPoint}
            />
          </div>
        </div>
      </div>

      {/* Project Metadata Modal */}
      <ProjectMetadataModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        project={project}
        onUpdateProject={handleUpdateProjectPartial}
        onImportPoints={handleImportPoints}
      />

      {/* PWA Installation Prompt Toast */}
      <PWAInstallPrompt />
    </div>
  );
}
