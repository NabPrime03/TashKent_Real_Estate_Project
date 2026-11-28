import { OpenLocationCode } from 'open-location-code';
import type { SearchLocation } from '../types/map';

const olc = new OpenLocationCode();
const INDIA_BBOX = '68.1,6.5,97.4,35.7';

/**
 * Parses DMS like `13°16'00.2"N 77°40'21.3"E` or decimal `13.2667, 77.6726`.
 */
export function parseDirectCoordinates(input: string): SearchLocation | null {
  const trimmed = input.trim();

  // 1. DMS format: 13°16'00.2"N 77°40'21.3"E (supports straight or curly quotes)
  const dmsRegex =
    /^(\d{1,3})\s*[°º]\s*(\d{1,2})\s*['’′]\s*(\d{1,2}(?:\.\d+)?)\s*["”″]?\s*([NS])\s*[,\s]+\s*(\d{1,3})\s*[°º]\s*(\d{1,2})\s*['’′]\s*(\d{1,2}(?:\.\d+)?)\s*["”″]?\s*([EW])$/i;
  const dmsMatch = trimmed.match(dmsRegex);
  if (dmsMatch) {
    const [, d1, m1, s1, ns, d2, m2, s2, ew] = dmsMatch;
    let lat = Number(d1) + Number(m1) / 60 + Number(s1) / 3600;
    let lng = Number(d2) + Number(m2) / 60 + Number(s2) / 3600;
    if (ns.toUpperCase() === 'S') lat = -lat;
    if (ew.toUpperCase() === 'W') lng = -lng;

    if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
      return {
        label: `${trimmed} (${lat.toFixed(6)}, ${lng.toFixed(6)})`,
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
      };
    }
  }

  // 2. Decimal lat, lng format: 13.266722, 77.672583
  const decRegex = /^(-?\d{1,2}(?:\.\d+)?)\s*[,\s]\s*(-?\d{1,3}(?:\.\d+)?)$/;
  const decMatch = trimmed.match(decRegex);
  if (decMatch) {
    const lat = Number(decMatch[1]);
    const lng = Number(decMatch[2]);
    if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
      return {
        label: `${lat.toFixed(6)}, ${lng.toFixed(6)}`,
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
      };
    }
  }

  return null;
}

/**
 * Extracts a Plus Code token (e.g. `7M8F+M2P` or `7J4V7M8F+M2P`) and optional locality.
 */
export function extractPlusCode(
  input: string
): { code: string; locality: string } | null {
  const match = input.trim().match(/^([23456789CFGHJMPQRVWX]+\+[23456789CFGHJMPQRVWX]*)\s*(.*)$/i);
  if (!match) return null;
  const code = match[1].toUpperCase();
  if (!olc.isValid(code)) return null;
  return {
    code,
    locality: match[2].replace(/^,\s*/, '').trim(),
  };
}

/**
 * Resolves a full or shortened Plus Code using Google's open-location-code library.
 * Short codes with a locality (e.g. `7M8F+M2P Lakshmipura, Karnataka`) geocode the locality first.
 */
export async function resolvePlusCode(
  code: string,
  locality: string,
  fallbackCenter: [number, number] | null,
  signal?: AbortSignal
): Promise<SearchLocation | null> {
  if (olc.isFull(code)) {
    const area = olc.decode(code);
    return {
      label: locality ? `${code} ${locality}` : code,
      lat: Number(area.latitudeCenter.toFixed(6)),
      lng: Number(area.longitudeCenter.toFixed(6)),
    };
  }

  if (!olc.isShort(code)) return null;

  let refLat = fallbackCenter?.[1] ?? 20.5937;
  let refLng = fallbackCenter?.[0] ?? 78.9629;

  if (locality) {
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(
      locality
    )}&limit=1&lang=en&bbox=${INDIA_BBOX}`;
    const res = await fetch(url, {
      signal,
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const data = (await res.json()) as {
        features?: Array<{ geometry: { coordinates: [number, number] } }>;
      };
      const coords = data.features?.[0]?.geometry?.coordinates;
      if (coords) {
        refLng = coords[0];
        refLat = coords[1];
      }
    }
  }

  const fullCode = olc.recoverNearest(code, refLat, refLng);
  const area = olc.decode(fullCode);
  return {
    label: locality ? `${code} ${locality} (${fullCode})` : `${code} (${fullCode})`,
    lat: Number(area.latitudeCenter.toFixed(6)),
    lng: Number(area.longitudeCenter.toFixed(6)),
  };
}
