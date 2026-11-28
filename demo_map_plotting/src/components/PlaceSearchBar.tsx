import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { SearchLocation } from '../types/map';
import {
  extractPlusCode,
  parseDirectCoordinates,
  resolvePlusCode,
} from '../utils/coordinateParser';

interface PhotonFeature {
  geometry: {
    coordinates: [number, number]; // [lng, lat]
  };
  properties: {
    name?: string;
    street?: string;
    city?: string;
    town?: string;
    village?: string;
    county?: string;
    district?: string;
    state?: string;
    country?: string;
    osm_value?: string;
  };
}

interface SuggestionItem extends SearchLocation {
  primary: string;
  secondary: string;
  placeType?: string;
}

interface Props {
  activeMarker: SearchLocation | null;
  viewportCenter?: [number, number] | null; // [lng, lat]
  onSelectLocation: (location: SearchLocation) => void;
  onClearMarker: () => void;
}

const INDIA_BBOX = '68.1,6.5,97.4,35.7';

function formatPhotonFeature(f: PhotonFeature): SuggestionItem {
  const p = f.properties;
  const [lng, lat] = f.geometry.coordinates;

  const primary = p.name || p.street || p.city || p.district || p.state || 'Unknown place';
  const secondaryParts = [
    p.street && p.street !== primary ? p.street : null,
    p.city || p.town || p.village || null,
    p.district || p.county || null,
    p.state || null,
  ].filter((v, idx, arr): v is string => Boolean(v) && v !== primary && arr.indexOf(v) === idx);

  const secondary = secondaryParts.join(', ');
  const label = secondary ? `${primary}, ${secondary}` : primary;

  return {
    label,
    primary,
    secondary,
    placeType: p.osm_value,
    lat,
    lng,
  };
}

export function PlaceSearchBar({
  activeMarker,
  viewportCenter,
  onSelectLocation,
  onClearMarker,
}: Props) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SuggestionItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const skipNextDebounceRef = useRef(false);

  const fetchSuggestions = async (text: string, autoSelectSingle: boolean) => {
    const trimmed = text.trim();
    if (!trimmed) {
      setResults([]);
      setError(null);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);

    try {
      // 1. Direct DMS or Decimal coordinates (e.g. 13°16'00.2"N 77°40'21.3"E)
      const direct = parseDirectCoordinates(trimmed);
      if (direct) {
        const item: SuggestionItem = {
          ...direct,
          primary: `${direct.lat.toFixed(5)}, ${direct.lng.toFixed(5)}`,
          secondary: trimmed,
          placeType: 'coordinates',
        };
        if (autoSelectSingle) {
          skipNextDebounceRef.current = true;
          setQuery(trimmed);
          setResults([]);
          onSelectLocation(direct);
        } else {
          setResults([item]);
        }
        setLoading(false);
        return;
      }

      // 2. Google Plus Code (e.g. 7M8F+M2P Lakshmipura, Karnataka)
      const plus = extractPlusCode(trimmed);
      if (plus) {
        const resolved = await resolvePlusCode(
          plus.code,
          plus.locality,
          viewportCenter ?? null,
          controller.signal
        );
        if (resolved) {
          const item: SuggestionItem = {
            ...resolved,
            primary: plus.code,
            secondary: plus.locality || `${resolved.lat}, ${resolved.lng}`,
            placeType: 'plus code',
          };
          if (autoSelectSingle) {
            skipNextDebounceRef.current = true;
            setQuery(resolved.label);
            setResults([]);
            onSelectLocation(resolved);
          } else {
            setResults([item]);
          }
          setLoading(false);
          return;
        }
      }

      const biasLng = viewportCenter?.[0] ?? 78.9629;
      const biasLat = viewportCenter?.[1] ?? 20.5937;
      const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(
        trimmed
      )}&limit=6&lang=en&bbox=${INDIA_BBOX}&lat=${biasLat}&lon=${biasLng}`;

      const res = await fetch(url, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });

      if (!res.ok) {
        throw new Error(`Search failed (${res.status})`);
      }

      const data = (await res.json()) as { features?: PhotonFeature[] };
      const mapped = (data.features ?? []).map(formatPhotonFeature);

      if (mapped.length === 0) {
        setResults([]);
        setError('No matching places found in India.');
      } else if (autoSelectSingle && mapped.length === 1) {
        skipNextDebounceRef.current = true;
        setQuery(mapped[0].primary);
        setResults([]);
        onSelectLocation(mapped[0]);
      } else {
        setResults(mapped);
      }
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        setError('Could not fetch suggestions. Check connection.');
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    if (skipNextDebounceRef.current) {
      skipNextDebounceRef.current = false;
      return;
    }

    const trimmed = query.trim();
    if (trimmed.length < 3) {
      abortRef.current?.abort();
      setResults([]);
      setError(null);
      setLoading(false);
      return;
    }

    const timer = setTimeout(() => {
      fetchSuggestions(trimmed, false);
    }, 350);

    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const handleSelect = (item: SuggestionItem) => {
    skipNextDebounceRef.current = true;
    setQuery(item.primary);
    setResults([]);
    setError(null);
    onSelectLocation({
      label: item.label,
      lat: item.lat,
      lng: item.lng,
    });
  };

  return (
    <View style={styles.wrapper}>
      <View style={styles.bar}>
        <TextInput
          style={styles.input}
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={() => fetchSuggestions(query, true)}
          placeholder="Search place, DMS coords, or Plus Code..."
          placeholderTextColor="#94a3b8"
          returnKeyType="search"
        />

        {(query.length > 0 || activeMarker) && (
          <Pressable
            style={styles.clearBtn}
            onPress={() => {
              abortRef.current?.abort();
              setQuery('');
              setResults([]);
              setError(null);
              setLoading(false);
              onClearMarker();
            }}
          >
            <Text style={styles.clearBtnText}>✕</Text>
          </Pressable>
        )}

        <Pressable
          style={styles.searchBtn}
          onPress={() => fetchSuggestions(query, true)}
        >
          {loading ? (
            <ActivityIndicator size="small" color="#ffffff" />
          ) : (
            <Text style={styles.searchBtnText}>Search</Text>
          )}
        </Pressable>
      </View>

      {error && (
        <View style={styles.feedbackBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {results.length > 0 && (
        <ScrollView style={styles.dropdown} keyboardShouldPersistTaps="handled">
          {results.map((item, idx) => (
            <Pressable
              key={`${item.lat}-${item.lng}-${idx}`}
              style={[
                styles.resultItem,
                idx < results.length - 1 && styles.resultDivider,
              ]}
              onPress={() => handleSelect(item)}
            >
              <View style={styles.resultHeader}>
                <Text style={styles.resultTitle} numberOfLines={1}>
                  {item.primary}
                </Text>
                {item.placeType && (
                  <Text style={styles.typeBadge}>{item.placeType}</Text>
                )}
              </View>
              {item.secondary.length > 0 && (
                <Text style={styles.resultSub} numberOfLines={1}>
                  {item.secondary}
                </Text>
              )}
            </Pressable>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    top: 46,
    left: 12,
    width: 350,
    maxWidth: '84%',
    zIndex: 20,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingLeft: 10,
    paddingRight: 4,
    paddingVertical: 4,
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 5,
    gap: 6,
  },
  input: {
    flex: 1,
    height: 34,
    fontSize: 13,
    color: '#0f172a',
  },
  clearBtn: {
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  clearBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#64748b',
  },
  searchBtn: {
    height: 32,
    paddingHorizontal: 12,
    borderRadius: 7,
    backgroundColor: '#0f172a',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 64,
  },
  searchBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  feedbackBox: {
    marginTop: 6,
    backgroundColor: '#ffffff',
    borderRadius: 8,
    padding: 8,
    borderWidth: 1,
    borderColor: '#fecaca',
  },
  errorText: {
    fontSize: 12,
    color: '#dc2626',
  },
  dropdown: {
    marginTop: 6,
    maxHeight: 240,
    backgroundColor: '#ffffff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 5,
  },
  resultItem: {
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  resultDivider: {
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  resultHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  resultTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  typeBadge: {
    fontSize: 10,
    fontWeight: '600',
    color: '#475569',
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    textTransform: 'capitalize',
  },
  resultSub: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
});
