import React, { useMemo, useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { PlotTourPhoto, PlotTourSpot, TourDirection } from '@/types';
import { PlotPanoramaCanvas } from './PlotPanoramaCanvas';

const DIR_ANGLES: Record<TourDirection, number> = {
  n: 0,
  ne: 45,
  e: 90,
  se: 135,
  s: 180,
  sw: 225,
  w: 270,
  nw: 315,
};

// Edge/corner positions (Option A) in % of viewer
const POS_A: Record<TourDirection, { x: number; y: number }> = {
  n: { x: 50, y: 16 },
  ne: { x: 88, y: 18 },
  e: { x: 94, y: 50 },
  se: { x: 88, y: 80 },
  s: { x: 50, y: 86 },
  sw: { x: 12, y: 80 },
  w: { x: 6, y: 50 },
  nw: { x: 12, y: 18 },
};

// Center-ground ring (Option B) in % of viewer
const CX_B = 50;
const CY_B = 78;
const RX_B = 9;
const RY_B = 7;

interface PlotTourViewerProps {
  plotNumber: string;
  tourPhotos: PlotTourPhoto[];
  tourSpots: PlotTourSpot[];
}

export function PlotTourViewer({
  plotNumber,
  tourPhotos,
  tourSpots,
}: PlotTourViewerProps) {
  const spots = useMemo<PlotTourSpot[]>(() => {
    if (tourSpots.length > 0) return tourSpots;
    return tourPhotos.map((ph, idx) => ({
      id: ph.id,
      plot: ph.plot,
      photo: ph.id,
      label: ph.label || `Spot ${idx + 1}`,
      is_entry: idx === 0,
      links: {},
      sort_order: idx,
    }));
  }, [tourSpots, tourPhotos]);

  const initialIdx = Math.max(
    0,
    spots.findIndex((s) => s.is_entry)
  );
  const [activeIdx, setActiveIdx] = useState(initialIdx);
  const [yaw, setYaw] = useState(0);
  const [pitch, setPitch] = useState(0);
  const [panProgress, setPanProgress] = useState(0);
  const [zoom, setZoom] = useState(1);

  const currentSpot = spots[activeIdx] || spots[0];
  const currentPhoto =
    tourPhotos.find((p) => p.id === currentSpot?.photo) || tourPhotos[0] || null;
  const is360 = currentPhoto ? currentPhoto.is_360 : true;

  const moveDirection = (dir: TourDirection) => {
    const targetId = currentSpot?.links?.[dir];
    if (!targetId) return;
    const nextIdx = spots.findIndex((s) => s.id === targetId);
    if (nextIdx === -1) return;
    setActiveIdx(nextIdx);
    setYaw(0);
    setPitch(0);
    setPanProgress(0);
  };

  if (Platform.OS !== 'web') {
    return (
      <View className="overflow-hidden rounded-2xl border border-[#b4c5ae] bg-[#0f241e]">
        <PlotPanoramaCanvas
          imageUrl={currentPhoto?.image || null}
          is360={is360}
          yaw={yaw}
          pitch={pitch}
          panProgress={panProgress}
          zoom={zoom}
          onChangeYaw={setYaw}
          onChangePan={setPanProgress}
          onChangePitch={setPitch}
          onChangeZoom={setZoom}
          height={280}
        />
        <View className="flex-row flex-wrap items-center justify-between gap-2 bg-[#1d4d40] p-3">
          <Text className="text-xs font-bold text-[#c6ad78]">
            {plotNumber} · {currentSpot?.label || 'Tour View'}
          </Text>
          <View className="flex-row flex-wrap gap-1.5">
            {spots.map((s, idx) => (
              <Pressable
                key={s.id}
                onPress={() => setActiveIdx(idx)}
                className={`rounded-full px-3 py-1 ${
                  idx === activeIdx ? 'bg-[#c6ad78]' : 'bg-white/15'
                }`}
              >
                <Text
                  className={`text-[11px] font-bold ${
                    idx === activeIdx ? 'text-[#1d4d40]' : 'text-white'
                  }`}
                >
                  {idx + 1}. {s.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>
    );
  }

  const activeLinkEntries = (
    Object.entries(currentSpot?.links || {}) as Array<[TourDirection, number]>
  ).filter(([, targetId]) => spots.some((s) => s.id === targetId));

  return (
    <div className="overflow-hidden rounded-2xl border border-[#b4c5ae] bg-white select-none">
      {/* Main Panorama Stage */}
      <div className="relative bg-[#0f241e]">
        <PlotPanoramaCanvas
          imageUrl={currentPhoto?.image || null}
          is360={is360}
          yaw={yaw}
          pitch={pitch}
          panProgress={panProgress}
          zoom={zoom}
          onChangeYaw={setYaw}
          onChangePan={setPanProgress}
          onChangePitch={setPitch}
          onChangeZoom={setZoom}
          height={360}
        />

        {/* Minimal Top Pill Bar */}
        <div className="pointer-events-none absolute top-3 left-3 right-3 z-10 flex items-center justify-between gap-2">
          <span className="rounded-full bg-black/60 px-3 py-1 text-xs font-bold text-white">
            {activeIdx + 1}. {currentSpot?.label} · Drag to look
          </span>
          <span className="rounded-full bg-black/60 px-2.5 py-1 text-xs font-bold text-[#c6ad78]">
            {is360 ? `360° · ${Math.round(yaw)}°` : `Panorama · ${Math.round(panProgress * 100)}%`}
          </span>
        </div>

        {/* Combined Mean(A, B) Perspective Ground Chevrons + Spot Name Labels */}
        {activeLinkEntries.map(([dir, targetId]) => {
          const target = spots.find((s) => s.id === targetId);
          if (!target) return null;
          const deg = DIR_ANGLES[dir] ?? 0;
          const rad = (deg * Math.PI) / 180;
          const a = POS_A[dir] || { x: 50, y: 50 };
          const xB = CX_B + Math.sin(rad) * RX_B;
          const yB = CY_B - Math.cos(rad) * RY_B;
          const xMean = (a.x + xB) / 2;
          const yMean = (a.y + yB) / 2;

          return (
            <button
              key={dir}
              type="button"
              onClick={() => moveDirection(dir)}
              title={`Move to ${target.label}`}
              style={{
                left: `${xMean.toFixed(1)}%`,
                top: `${yMean.toFixed(1)}%`,
                transform: 'translate(-50%, -50%)',
              }}
              className="group absolute z-10 flex flex-col items-center gap-0.5 transition hover:scale-105"
            >
              <span
                style={{
                  transform: `perspective(120px) rotateX(45deg) rotate(${deg}deg)`,
                }}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/35 bg-black/55 text-white shadow-lg transition group-hover:bg-[#c6ad78] group-hover:text-[#1d4d40]"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-5 w-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={3.2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="5 15 12 8 19 15" />
                </svg>
              </span>
              <span className="whitespace-nowrap rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-bold text-white shadow group-hover:bg-[#c6ad78] group-hover:text-[#1d4d40]">
                {target.label}
              </span>
            </button>
          );
        })}

        {/* Compact Circular Corner Look & Zoom Controls */}
        <div className="absolute right-3 bottom-3 z-10 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              is360
                ? setYaw((y) => ((y - 45) % 360 + 360) % 360)
                : setPanProgress((p) => Math.max(0, p - 0.2))
            }
            title="Look Left"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-black/65 text-xs font-bold text-white"
          >
            ⟲
          </button>
          <button
            type="button"
            onClick={() =>
              is360
                ? setYaw((y) => (y + 45) % 360)
                : setPanProgress((p) => Math.min(1, p + 0.2))
            }
            title="Look Right"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-black/65 text-xs font-bold text-white"
          >
            ⟳
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.8, Number((z - 0.2).toFixed(2))))}
            title="Zoom Out"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-black/65 text-sm font-bold text-white"
          >
            −
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.4, Number((z + 0.2).toFixed(2))))}
            title="Zoom In"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-black/65 text-sm font-bold text-white"
          >
            +
          </button>
        </div>
      </div>

      {/* Dedicated Spot Switcher Bar Below the Photo */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#1d4d40] p-3 text-xs text-white">
        <div className="flex flex-wrap items-center gap-1.5">
          {spots.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setActiveIdx(idx);
                setYaw(0);
                setPitch(0);
                setPanProgress(0);
              }}
              className={`rounded-full px-3 py-1 font-bold transition ${
                idx === activeIdx
                  ? 'bg-[#c6ad78] text-[#1d4d40]'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              {idx + 1}. {s.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => {
            setActiveIdx(initialIdx);
            setYaw(0);
            setPitch(0);
            setPanProgress(0);
            setZoom(1);
          }}
          className="rounded-lg bg-white/15 px-3 py-1 font-bold text-white hover:bg-white/25"
        >
          Reset View
        </button>
      </div>
    </div>
  );
}
