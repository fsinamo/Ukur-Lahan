export interface BoundaryPoint {
  id: string;
  lat: number;
  lng: number;
  label?: string;
  note?: string;
}

export type AreaUnit = 'm2' | 'ha' | 'are' | 'rante' | 'km2' | 'acre' | 'ft2';
export type DistanceUnit = 'm' | 'km' | 'ft';

export type MapTileProvider = 'google-hybrid' | 'google-sat' | 'esri-sat' | 'osm';

export interface LandProject {
  id: string;
  title: string;
  ownerName: string;
  locationAddress: string;
  notes: string;
  date: string;
  points: BoundaryPoint[];
  strokeColor: string;
  fillColor: string;
  fillOpacity: number;
  strokeWidth: number;
  areaUnit: AreaUnit;
  distanceUnit: DistanceUnit;
}

export interface SegmentInfo {
  fromIndex: number;
  toIndex: number;
  distanceMeters: number;
}

export interface MeasurementResult {
  areaSqMeters: number;
  perimeterMeters: number;
  segments: SegmentInfo[];
  formattedArea: Record<AreaUnit, string>;
  formattedPerimeter: Record<DistanceUnit, string>;
}
