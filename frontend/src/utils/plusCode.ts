// Open Location Code (Google Plus Code) encoder/decoder + India-scoped Photon/Nominatim helpers.

const CODE_ALPHABET = '23456789CFGHJMPQRVWX';
const SEPARATOR = '+';
const SEPARATOR_POSITION = 8;
const PAIR_RESOLUTIONS = [20.0, 1.0, 0.05, 0.0025, 0.000125];

function clipLatitude(lat: number): number {
  return Math.min(90, Math.max(-90, lat));
}

function normalizeLongitude(lng: number): number {
  let out = lng;
  while (out < -180) out += 360;
  while (out >= 180) out -= 360;
  return out;
}

/**
 * Encodes (latitude, longitude) into a standard 10-character Google Plus Code.
 */
export function encodePlusCode(latitude: number, longitude: number): string {
  let lat = clipLatitude(latitude);
  let lng = normalizeLongitude(longitude);
  if (lat === 90) lat -= 0.000125;

  lat += 90;
  lng += 180;

  let code = '';
  for (let i = 0; i < 5; i++) {
    const res = PAIR_RESOLUTIONS[i];
    const latDigit = Math.min(19, Math.floor(lat / res));
    const lngDigit = Math.min(19, Math.floor(lng / res));
    lat -= latDigit * res;
    lng -= lngDigit * res;
    code += CODE_ALPHABET[latDigit] + CODE_ALPHABET[lngDigit];
    if (i === 3) {
      code += SEPARATOR;
    }
  }
  return code;
}

/**
 * Decodes a full (8+ character) Google Plus Code into its center (lat, lng), or null if invalid.
 */
export function decodePlusCode(rawCode: string): { lat: number; lng: number } | null {
  const cleaned = rawCode.trim().toUpperCase().split(/\s+/)[0] || '';
  const plusIdx = cleaned.indexOf(SEPARATOR);
  if (plusIdx === -1 || plusIdx > SEPARATOR_POSITION) return null;

  const stripped = cleaned.replace(SEPARATOR, '').replace(/0/g, '');
  if (stripped.length < 4) return null;

  for (const ch of stripped) {
    if (!CODE_ALPHABET.includes(ch)) return null;
  }

  let lat = 0;
  let lng = 0;
  let latRes = 400;
  let lngRes = 400;

  const pairCount = Math.min(5, Math.floor(stripped.length / 2));
  for (let i = 0; i < pairCount; i++) {
    latRes /= 20;
    lngRes /= 20;
    const latVal = CODE_ALPHABET.indexOf(stripped[i * 2]);
    const lngVal = CODE_ALPHABET.indexOf(stripped[i * 2 + 1]);
    lat += latVal * latRes;
    lng += lngVal * lngRes;
  }

  return {
    lat: Number((lat - 90 + latRes / 2).toFixed(6)),
    lng: Number((lng - 180 + lngRes / 2).toFixed(6)),
  };
}

export interface PlaceSuggestion {
  display_name: string;
  lat: string;
  lon: string;
}

/**
 * Searches Indian places using Photon (prefix autocomplete) + Nominatim fallback/merge
 * so both partial words and full addresses/pincodes appear in recommendations.
 */
export async function searchIndianPlaces(
  query: string,
  limit = 5
): Promise<PlaceSuggestion[]> {
  const q = query.trim();
  if (q.length < 2) return [];

  const photonPromise = (async (): Promise<PlaceSuggestion[]> => {
    try {
      const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(
        q
      )}&lat=20.5937&lon=78.9629&limit=${limit * 2}&lang=en`;
      const res = await fetch(url, { headers: { Accept: 'application/json' } });
      if (!res.ok) return [];
      const data = await res.json();
      const features = Array.isArray(data?.features) ? data.features : [];
      const indian = features.filter(
        (f: any) =>
          f?.properties?.countrycode === 'IN' || f?.properties?.country === 'India'
      );
      const list = (indian.length > 0 ? indian : features).slice(0, limit);
      return list.map((f: any) => {
        const p = f?.properties || {};
        const coords = f?.geometry?.coordinates || [77.5946, 12.9716];
        const parts = [
          p.name,
          p.street,
          p.district || p.county,
          p.city,
          p.state,
          p.postcode,
          p.country,
        ].filter(Boolean);
        const uniqueParts = parts.filter(
          (v: string, idx: number, arr: string[]) => arr.indexOf(v) === idx
        );
        return {
          display_name: uniqueParts.join(', '),
          lat: String(coords[1]),
          lon: String(coords[0]),
        };
      });
    } catch {
      return [];
    }
  })();

  const nominatimPromise = (async (): Promise<PlaceSuggestion[]> => {
    if (q.length < 3) return [];
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=in&limit=${limit}&q=${encodeURIComponent(
        q
      )}`;
      const res = await fetch(url, { headers: { Accept: 'application/json' } });
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  })();

  const [photonResults, nominatimResults] = await Promise.all([
    photonPromise,
    nominatimPromise,
  ]);

  const seen = new Set<string>();
  const merged: PlaceSuggestion[] = [];
  for (const item of [...photonResults, ...nominatimResults]) {
    if (!item.display_name) continue;
    const key = `${Number(item.lat).toFixed(3)},${Number(item.lon).toFixed(3)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(item);
    if (merged.length >= limit) break;
  }
  return merged;
}

/**
 * Reverse-geocodes (lat, lng) into a human-readable address via Nominatim.
 */
export async function reverseGeocode(lat: number, lng: number): Promise<string> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`;
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
    const data = await res.json();
    return data?.display_name || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  } catch {
    return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  }
}
