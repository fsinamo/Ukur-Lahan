import * as turf from '@turf/turf';
import { BoundaryPoint, MeasurementResult, AreaUnit, DistanceUnit, SegmentInfo } from '../types';

/**
 * Calculates geodesic distance between two lat/lng coordinates in meters
 */
export function calculateDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const from = turf.point([lng1, lat1]);
  const to = turf.point([lng2, lat2]);
  // turf.distance returns distance in kilometers by default
  return turf.distance(from, to, { units: 'meters' });
}

/**
 * Calculates area in m² and perimeter in meters for a closed polygon of points
 */
export function calculateMeasurements(points: BoundaryPoint[]): MeasurementResult {
  if (points.length < 3) {
    // Under 3 points, calculate linear perimeter only, area is 0
    let perimeterMeters = 0;
    const segments: SegmentInfo[] = [];

    for (let i = 0; i < points.length - 1; i++) {
      const dist = calculateDistance(
        points[i].lat,
        points[i].lng,
        points[i + 1].lat,
        points[i + 1].lng
      );
      perimeterMeters += dist;
      segments.push({
        fromIndex: i,
        toIndex: i + 1,
        distanceMeters: dist,
      });
    }

    return {
      areaSqMeters: 0,
      perimeterMeters,
      segments,
      formattedArea: formatAreaMap(0),
      formattedPerimeter: formatDistanceMap(perimeterMeters),
    };
  }

  // Build Turf Polygon [lng, lat]
  const coordinates = points.map((p) => [p.lng, p.lat]);
  // Close the loop
  coordinates.push([points[0].lng, points[0].lat]);

  try {
    const polygon = turf.polygon([coordinates]);
    const areaSqMeters = turf.area(polygon);

    let perimeterMeters = 0;
    const segments: SegmentInfo[] = [];

    for (let i = 0; i < points.length; i++) {
      const nextIndex = (i + 1) % points.length;
      const dist = calculateDistance(
        points[i].lat,
        points[i].lng,
        points[nextIndex].lat,
        points[nextIndex].lng
      );
      perimeterMeters += dist;
      segments.push({
        fromIndex: i,
        toIndex: nextIndex,
        distanceMeters: dist,
      });
    }

    return {
      areaSqMeters,
      perimeterMeters,
      segments,
      formattedArea: formatAreaMap(areaSqMeters),
      formattedPerimeter: formatDistanceMap(perimeterMeters),
    };
  } catch (err) {
    console.error('Error calculating polygon area:', err);
    return {
      areaSqMeters: 0,
      perimeterMeters: 0,
      segments: [],
      formattedArea: formatAreaMap(0),
      formattedPerimeter: formatDistanceMap(0),
    };
  }
}

/**
 * Formats a number in standard Indonesian locale with specified decimals
 */
export function formatNumber(val: number, decimals = 2): string {
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  }).format(val);
}

/**
 * Formats area into all supported units
 */
export function formatAreaMap(m2: number): Record<AreaUnit, string> {
  const ha = m2 / 10000;
  const are = m2 / 100;
  const rante = m2 / 400; // 1 Rante = 400 m² (Ukuran lokal populer)
  const km2 = m2 / 1000000;
  const acre = m2 / 4046.8564224;
  const ft2 = m2 * 10.7639104;

  return {
    m2: `${formatNumber(m2, 2)} m²`,
    ha: `${formatNumber(ha, 4)} Ha`,
    are: `${formatNumber(are, 2)} Are`,
    rante: `${formatNumber(rante, 2)} Rante`,
    km2: `${formatNumber(km2, 6)} km²`,
    acre: `${formatNumber(acre, 3)} Acre`,
    ft2: `${formatNumber(ft2, 2)} ft²`,
  };
}

/**
 * Formats distance/perimeter into all supported units
 */
export function formatDistanceMap(meters: number): Record<DistanceUnit, string> {
  const km = meters / 1000;
  const ft = meters * 3.28084;

  return {
    m: `${formatNumber(meters, 2)} m`,
    km: `${formatNumber(km, 3)} km`,
    ft: `${formatNumber(ft, 1)} ft`,
  };
}

/**
 * Converts decimal coordinates to Degrees, Minutes, Seconds (DMS) string
 */
export function toDMS(coordinate: number, isLatitude: boolean): string {
  const absolute = Math.abs(coordinate);
  const degrees = Math.floor(absolute);
  const minutesNotTruncated = (absolute - degrees) * 60;
  const minutes = Math.floor(minutesNotTruncated);
  const seconds = ((minutesNotTruncated - minutes) * 60).toFixed(2);

  let direction = '';
  if (isLatitude) {
    direction = coordinate >= 0 ? 'U' : 'S'; // Utara / Selatan
  } else {
    direction = coordinate >= 0 ? 'B' : 'B'; // Timur / Barat
    direction = coordinate >= 0 ? 'T' : 'B';
  }

  return `${degrees}°${minutes}'${seconds}" ${direction}`;
}
