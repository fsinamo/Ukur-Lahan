import React, { useEffect, useRef, useState, useCallback } from 'react';
import L from 'leaflet';
import { BoundaryPoint, MapTileProvider } from '../types';
import { calculateDistance, formatNumber } from '../utils/geoMath';
import { MapPin, Navigation, Search, Layers, Compass, Crosshair } from 'lucide-react';

interface MapContainerProps {
  points: BoundaryPoint[];
  onPointsChange: (newPoints: BoundaryPoint[]) => void;
  selectedTile: MapTileProvider;
  onTileChange: (tile: MapTileProvider) => void;
  strokeColor: string;
  fillColor: string;
  fillOpacity: number;
  strokeWidth: number;
  activePointId: string | null;
  onSelectPoint: (id: string | null) => void;
}

export const MapContainer: React.FC<MapContainerProps> = ({
  points,
  onPointsChange,
  selectedTile,
  onTileChange,
  strokeColor,
  fillColor,
  fillOpacity,
  strokeWidth,
  activePointId,
  onSelectPoint,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const markersRef = useRef<Map<string, L.Marker>>(new Map());
  const polygonRef = useRef<L.Polygon | null>(null);
  const polylineRef = useRef<L.Polyline | null>(null);
  const segmentLabelsRef = useRef<L.Marker[]>([]);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Array<{ display_name: string; lat: string; lon: string }>>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [userLocation, setUserLocation] = useState<[number, number] | null>(null);
  const [isLocating, setIsLocating] = useState(false);

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    // Default center: Indonesia
    const defaultCenter: [number, number] = [-2.5489, 118.0149];
    const defaultZoom = 5;

    const map = L.map(mapContainerRef.current, {
      center: defaultCenter,
      zoom: defaultZoom,
      zoomControl: false,
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    mapInstanceRef.current = map;

    // Try auto-locating on first load
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const { latitude, longitude } = pos.coords;
          setUserLocation([latitude, longitude]);
          if (points.length === 0) {
            map.setView([latitude, longitude], 17);
          }
        },
        () => {
          console.log('User location permission declined or unavailable');
        },
        { enableHighAccuracy: true, timeout: 8000 }
      );
    }

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // Handle Tile Provider Updates
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    let url = '';
    let attribution = '';
    let maxZoom = 20;

    switch (selectedTile) {
      case 'google-hybrid':
        url = 'https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}';
        attribution = '&copy; Google Earth';
        maxZoom = 21;
        break;
      case 'google-sat':
        url = 'https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}';
        attribution = '&copy; Google Earth';
        maxZoom = 21;
        break;
      case 'esri-sat':
        url = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
        attribution = 'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community';
        maxZoom = 19;
        break;
      case 'osm':
      default:
        url = 'https://{s}.tile.openstreetmap.org/{z}/{y}/{x}.png';
        attribution = '&copy; OpenStreetMap contributors';
        maxZoom = 19;
        break;
    }

    const newTileLayer = L.tileLayer(url, { attribution, maxZoom }).addTo(map);
    tileLayerRef.current = newTileLayer;
  }, [selectedTile]);

  // Click on map to add point
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    const handleMapClick = (e: L.LeafletMouseEvent) => {
      const newPoint: BoundaryPoint = {
        id: 'pt_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
        lat: e.latlng.lat,
        lng: e.latlng.lng,
      };

      onPointsChange([...points, newPoint]);
    };

    map.on('click', handleMapClick);
    return () => {
      map.off('click', handleMapClick);
    };
  }, [points, onPointsChange]);

  // Render Markers, Polygon, Segment Lengths, and Handle Dragging
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    // 1. Sync Markers
    const currentMarkerIds = new Set(points.map((p) => p.id));

    // Remove obsolete markers
    markersRef.current.forEach((marker, id) => {
      if (!currentMarkerIds.has(id)) {
        map.removeLayer(marker);
        markersRef.current.delete(id);
      }
    });

    // Create or update markers
    points.forEach((point, idx) => {
      const isSelected = point.id === activePointId;
      const sequenceNum = idx + 1;

      // Custom HTML Marker Icon with Draggable style
      const iconHtml = `
        <div class="relative group cursor-grab active:cursor-grabbing flex items-center justify-center">
          <div class="w-8 h-8 rounded-full ${
            isSelected ? 'bg-amber-400 text-slate-900 ring-4 ring-amber-300' : 'bg-emerald-600 text-white'
          } border-2 border-white shadow-xl flex items-center justify-center font-bold text-xs transition-transform transform group-hover:scale-110">
            ${sequenceNum}
          </div>
          <div class="absolute -bottom-1 w-2 h-2 bg-white rotate-45"></div>
        </div>
      `;

      const customIcon = L.divIcon({
        html: iconHtml,
        className: 'custom-map-marker',
        iconSize: [32, 32],
        iconAnchor: [16, 32],
      });

      let marker = markersRef.current.get(point.id);

      if (!marker) {
        marker = L.marker([point.lat, point.lng], {
          icon: customIcon,
          draggable: true,
        }).addTo(map);

        // Marker click listener
        marker.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          onSelectPoint(point.id);
        });

        // Realtime marker DRAG listeners!
        marker.on('drag', (e: L.LeafletEvent) => {
          const targetMarker = e.target as L.Marker;
          const newLatLng = targetMarker.getLatLng();

          // Update points in state live
          const updatedPoints = points.map((p) =>
            p.id === point.id ? { ...p, lat: newLatLng.lat, lng: newLatLng.lng } : p
          );
          onPointsChange(updatedPoints);
        });

        marker.on('dragend', (e: L.LeafletEvent) => {
          const targetMarker = e.target as L.Marker;
          const newLatLng = targetMarker.getLatLng();

          const updatedPoints = points.map((p) =>
            p.id === point.id ? { ...p, lat: newLatLng.lat, lng: newLatLng.lng } : p
          );
          onPointsChange(updatedPoints);
        });

        markersRef.current.set(point.id, marker);
      } else {
        marker.setLatLng([point.lat, point.lng]);
        marker.setIcon(customIcon);
      }
    });

    // 2. Render Polygon & Polyline
    if (polygonRef.current) {
      map.removeLayer(polygonRef.current);
      polygonRef.current = null;
    }
    if (polylineRef.current) {
      map.removeLayer(polylineRef.current);
      polylineRef.current = null;
    }

    // Clear old segment labels
    segmentLabelsRef.current.forEach((lbl) => map.removeLayer(lbl));
    segmentLabelsRef.current = [];

    const latLngs: [number, number][] = points.map((p) => [p.lat, p.lng]);

    if (points.length >= 3) {
      // Draw Polygon
      polygonRef.current = L.polygon(latLngs, {
        color: strokeColor,
        weight: strokeWidth,
        fillColor: fillColor,
        fillOpacity: fillOpacity,
      }).addTo(map);

      // Render Segment Length Overlay Labels on Polygon Edges
      for (let i = 0; i < points.length; i++) {
        const nextIdx = (i + 1) % points.length;
        const p1 = points[i];
        const p2 = points[nextIdx];

        const distMeters = calculateDistance(p1.lat, p1.lng, p2.lat, p2.lng);
        const midLat = (p1.lat + p2.lat) / 2;
        const midLng = (p1.lng + p2.lng) / 2;

        const labelHtml = `
          <div class="px-2 py-0.5 rounded bg-slate-900/90 text-amber-300 border border-amber-500/40 text-[10px] font-semibold font-mono whitespace-nowrap shadow-md pointer-events-none">
            ${formatNumber(distMeters, 1)} m
          </div>
        `;

        const labelIcon = L.divIcon({
          html: labelHtml,
          className: 'segment-label-icon',
          iconAnchor: [20, 10],
        });

        const labelMarker = L.marker([midLat, midLng], {
          icon: labelIcon,
          interactive: false,
        }).addTo(map);

        segmentLabelsRef.current.push(labelMarker);
      }
    } else if (points.length === 2) {
      // Draw Polyline for 2 points
      polylineRef.current = L.polyline(latLngs, {
        color: strokeColor,
        weight: strokeWidth,
        dashArray: '6, 6',
      }).addTo(map);

      const p1 = points[0];
      const p2 = points[1];
      const distMeters = calculateDistance(p1.lat, p1.lng, p2.lat, p2.lng);
      const midLat = (p1.lat + p2.lat) / 2;
      const midLng = (p1.lng + p2.lng) / 2;

      const labelHtml = `
        <div class="px-2 py-0.5 rounded bg-slate-900/90 text-amber-300 border border-amber-500/40 text-[11px] font-semibold font-mono whitespace-nowrap shadow-md pointer-events-none">
          Jarak: ${formatNumber(distMeters, 2)} m
        </div>
      `;

      const labelIcon = L.divIcon({
        html: labelHtml,
        className: 'segment-label-icon',
        iconAnchor: [25, 10],
      });

      const labelMarker = L.marker([midLat, midLng], {
        icon: labelIcon,
        interactive: false,
      }).addTo(map);

      segmentLabelsRef.current.push(labelMarker);
    }
  }, [
    points,
    strokeColor,
    fillColor,
    fillOpacity,
    strokeWidth,
    activePointId,
    onPointsChange,
    onSelectPoint,
  ]);

  // Handle location search via Nominatim
  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    setIsSearching(true);
    try {
      // 1. Search with Indonesia countrycode restriction first for better local precision
      let res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
          searchQuery
        )}&limit=5&countrycodes=id`
      );
      let data = await res.json();

      // 2. Fallback search globally without country restriction if no results found
      if (!data || data.length === 0) {
        res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
            searchQuery
          )}&limit=5`
        );
        data = await res.json();
      }

      setSearchResults(data || []);

      if (data && data.length > 0) {
        const first = data[0];
        const lat = parseFloat(first.lat);
        const lng = parseFloat(first.lon);
        if (mapInstanceRef.current && !isNaN(lat) && !isNaN(lng)) {
          mapInstanceRef.current.flyTo([lat, lng], 17, { animate: true, duration: 1.2 });
        }
      } else {
        alert(`Lokasi "${searchQuery}" tidak ditemukan. Silakan coba kata kunci yang lebih spesifik.`);
      }
    } catch (err) {
      console.error('Search failed:', err);
      alert('Gagal melakukan pencarian lokasi. Pastikan perangkat terhubung ke internet.');
    } finally {
      setIsSearching(false);
    }
  };

  const handleSelectSearchResult = (result: { lat: string; lon: string; display_name: string }) => {
    const map = mapInstanceRef.current;
    if (!map) return;

    const lat = parseFloat(result.lat);
    const lng = parseFloat(result.lon);

    if (!isNaN(lat) && !isNaN(lng)) {
      map.flyTo([lat, lng], 17, { animate: true, duration: 1.2 });
    }
    setSearchResults([]);
  };

  // Zoom to fit points
  const handleFitBounds = useCallback(() => {
    const map = mapInstanceRef.current;
    if (!map || points.length === 0) return;

    const bounds = L.latLngBounds(points.map((p) => [p.lat, p.lng]));
    map.fitBounds(bounds, { padding: [50, 50], maxZoom: 19 });
  }, [points]);

  // Go to current GPS location
  const handleGoToUserLocation = () => {
    const map = mapInstanceRef.current;
    if (!map) return;

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setUserLocation([latitude, longitude]);
        map.setView([latitude, longitude], 18);
        setIsLocating(false);
      },
      (err) => {
        alert('Gagal mengambil lokasi GPS: ' + err.message);
        setIsLocating(false);
      },
      { enableHighAccuracy: true }
    );
  };

  return (
    <div id="map-capture-container" className="w-full h-full relative overflow-hidden flex flex-col">
      {/* Search & Header Controls Overlay */}
      <div className="absolute top-3 left-3 right-3 z-[1000] flex flex-col md:flex-row gap-2 max-w-xl pointer-events-auto">
        {/* Search Bar */}
        <div className="relative flex-1">
          <form onSubmit={handleSearch} className="relative">
            <input
              type="text"
              placeholder="Cari lokasi, kota, atau desa di Indonesia..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-24 py-2.5 rounded-xl bg-slate-900/90 text-white text-sm border border-slate-700/80 shadow-2xl backdrop-blur-md focus:outline-none focus:ring-2 focus:ring-emerald-500 placeholder-slate-400"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <button
              type="submit"
              disabled={isSearching}
              className="absolute right-1.5 top-1.5 bottom-1.5 px-3 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg transition-colors flex items-center gap-1"
            >
              {isSearching ? 'Mencari...' : 'Cari'}
            </button>
          </form>

          {/* Search Results Dropdown */}
          {searchResults.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-1.5 bg-slate-900/95 border border-slate-700/80 rounded-xl shadow-2xl backdrop-blur-md overflow-hidden max-h-60 overflow-y-auto z-[1001]">
              {searchResults.map((item, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSelectSearchResult(item)}
                  className="w-full text-left px-3.5 py-2.5 hover:bg-emerald-600/20 text-xs text-slate-200 border-b border-slate-800/80 last:border-0 flex items-start gap-2"
                >
                  <MapPin className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span className="line-clamp-2">{item.display_name}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Tile Provider Switcher */}
        <div className="flex items-center gap-1 bg-slate-900/90 border border-slate-700/80 rounded-xl p-1 shadow-2xl backdrop-blur-md shrink-0 self-start md:self-auto">
          <button
            onClick={() => onTileChange('google-hybrid')}
            title="Satelit Google Earth (Hibrida)"
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
              selectedTile === 'google-hybrid'
                ? 'bg-emerald-600 text-white shadow-md'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            Google Earth
          </button>
          <button
            onClick={() => onTileChange('esri-sat')}
            title="Satelit Esri"
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
              selectedTile === 'esri-sat'
                ? 'bg-emerald-600 text-white shadow-md'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            Esri Sat
          </button>
          <button
            onClick={() => onTileChange('osm')}
            title="Peta Jalan OpenStreetMap"
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
              selectedTile === 'osm'
                ? 'bg-emerald-600 text-white shadow-md'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            Peta Jalan
          </button>
        </div>
      </div>

      {/* Quick Action Floating Controls (Right Side) */}
      <div className="absolute right-3 top-20 z-[1000] flex flex-col gap-2 pointer-events-auto">
        {/* GPS Location Button */}
        <button
          onClick={handleGoToUserLocation}
          title="Ke Lokasi GPS Saya"
          disabled={isLocating}
          className="p-3 bg-slate-900/90 border border-slate-700/80 rounded-xl shadow-2xl backdrop-blur-md text-emerald-400 hover:bg-emerald-600 hover:text-white transition-all flex items-center justify-center"
        >
          <Navigation className={`w-5 h-5 ${isLocating ? 'animate-spin' : ''}`} />
        </button>

        {/* Fit Bounds Button */}
        {points.length > 0 && (
          <button
            onClick={handleFitBounds}
            title="Fokuskan Semua Titik Lahan"
            className="p-3 bg-slate-900/90 border border-slate-700/80 rounded-xl shadow-2xl backdrop-blur-md text-amber-400 hover:bg-amber-500 hover:text-slate-900 transition-all flex items-center justify-center"
          >
            <Crosshair className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Map Hint Badge */}
      <div className="absolute bottom-4 left-3 z-[1000] pointer-events-none">
        <div className="bg-slate-900/85 border border-slate-700/80 backdrop-blur-md px-3 py-1.5 rounded-lg shadow-xl text-xs text-slate-300 flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
          <span>Klik peta untuk menambah titik • Geser titik untuk mengubah batas</span>
        </div>
      </div>

      {/* Leaflet Canvas Container */}
      <div ref={mapContainerRef} className="w-full h-full z-0 bg-slate-950" />
    </div>
  );
};
