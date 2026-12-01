import React, { useState } from 'react';
import { Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { TourDirection } from '@/types';
import { PlotPanoramaCanvas } from '@/components/plot/PlotPanoramaCanvas';

export interface DraftTourPhoto {
  localId: string;
  serverId?: number;
  label: string;
  previewUrl: string | null;
  fileName: string;
  file: any | null;
  is360: boolean;
}

export interface DraftTourSpot {
  localId: string;
  label: string;
  photoLocalId: string | null;
  is360: boolean;
  links: Partial<Record<TourDirection, string>>;
}

export interface DraftRecordedMove {
  fromLabel: string;
  dir: TourDirection;
  toLabel: string;
}

export interface DraftPlotTour {
  uploadedPhotos: DraftTourPhoto[];
  tourSpots: DraftTourSpot[];
  recordedMoves: DraftRecordedMove[];
  activeSpotIdx: number;
}

const DIRS: TourDirection[] = ['nw', 'n', 'ne', 'w', 'e', 'sw', 's', 'se'];
const DIR_GRID: Array<TourDirection | 'center'> = [
  'nw',
  'n',
  'ne',
  'w',
  'center',
  'e',
  'sw',
  's',
  'se',
];
const DIR_ICONS: Record<TourDirection, string> = {
  nw: '↖',
  n: '↑',
  ne: '↗',
  w: '←',
  e: '→',
  sw: '↙',
  s: '↓',
  se: '↘',
};
const OPPOSITE_DIR: Record<TourDirection, TourDirection> = {
  n: 's',
  s: 'n',
  e: 'w',
  w: 'e',
  nw: 'se',
  se: 'nw',
  ne: 'sw',
  sw: 'ne',
};

export function createEmptyDraftTour(): DraftPlotTour {
  const firstPhotoId = `photo-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  return {
    uploadedPhotos: [
      {
        localId: firstPhotoId,
        label: 'Photo 1',
        previewUrl: null,
        fileName: '',
        file: null,
        is360: true,
      },
    ],
    tourSpots: [
      {
        localId: `spot-${Date.now()}-1`,
        label: 'Road Entry',
        photoLocalId: firstPhotoId,
        is360: true,
        links: {},
      },
    ],
    recordedMoves: [],
    activeSpotIdx: 0,
  };
}

interface PlotTourStudioProps {
  plotLabel: string;
  tour: DraftPlotTour;
  onChange: (nextTour: DraftPlotTour) => void;
  onBack: () => void;
}

export function PlotTourStudio({ plotLabel, tour, onChange, onBack }: PlotTourStudioProps) {
  const [yaw, setYaw] = useState(0);
  const [pitch, setPitch] = useState(0);
  const [panProgress, setPanProgress] = useState(0);
  const [zoom, setZoom] = useState(1);

  const [pendingDirPick, setPendingDirPick] = useState<TourDirection | null>(null);
  const [newSpotName, setNewSpotName] = useState('');
  const [newSpotFile, setNewSpotFile] = useState<any | null>(null);
  const [pendingPhotoIdx, setPendingPhotoIdx] = useState<number | null>(null);
  const [editLinksMode, setEditLinksMode] = useState(false);

  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [insertSide, setInsertSide] = useState<'left' | 'right'>('left');

  const { uploadedPhotos, tourSpots, recordedMoves, activeSpotIdx } = tour;
  const currentSpot = tourSpots[activeSpotIdx] || tourSpots[0];
  const currentPhoto =
    uploadedPhotos.find((p) => p.localId === currentSpot?.photoLocalId && p.previewUrl) || null;
  const is360Mode = currentPhoto ? currentPhoto.is360 : currentSpot?.is360 ?? true;

  const updateTour = (patch: Partial<DraftPlotTour>) => {
    onChange({ ...tour, ...patch });
  };

  const readWebImageFile = (file: File): Promise<{ url: string; is360: boolean }> =>
    new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const url = String(e.target?.result || '');
        const img = new window.Image();
        img.onload = () => {
          const iw = img.naturalWidth || img.width;
          const ih = img.naturalHeight || img.height;
          resolve({ url, is360: ih > 0 ? iw / ih >= 1.9 : true });
        };
        img.src = url;
      };
      reader.readAsDataURL(file);
    });

  const handleBatchUploadWeb = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const nextPhotos = [...uploadedPhotos];
    const startIdx = nextPhotos.length === 1 && !nextPhotos[0].previewUrl ? 0 : nextPhotos.length;
    const arr = Array.from(files);

    for (let i = 0; i < arr.length; i++) {
      const f = arr[i];
      const { url, is360 } = await readWebImageFile(f);
      const item: DraftTourPhoto = {
        localId: `photo-${Date.now()}-${i}-${Math.floor(Math.random() * 1000)}`,
        label: f.name.replace(/\.[^/.]+$/, ''),
        previewUrl: url,
        fileName: f.name,
        file: f,
        is360,
      };
      if (startIdx + i < nextPhotos.length) {
        nextPhotos[startIdx + i] = item;
      } else {
        nextPhotos.push(item);
      }
    }

    const nextSpots = [...tourSpots];
    if (nextSpots[activeSpotIdx] && !currentPhoto && nextPhotos[startIdx]) {
      nextSpots[activeSpotIdx] = {
        ...nextSpots[activeSpotIdx],
        photoLocalId: nextPhotos[startIdx].localId,
        is360: nextPhotos[startIdx].is360,
      };
    }

    updateTour({ uploadedPhotos: nextPhotos, tourSpots: nextSpots });
    setYaw(0);
    setPanProgress(0);
  };

  const handleReplaceLibraryPhotoWeb = async (photoIdx: number, file: File | undefined) => {
    if (!file) return;
    const { url, is360 } = await readWebImageFile(file);
    const nextPhotos = uploadedPhotos.map((p, idx) =>
      idx === photoIdx
        ? {
            ...p,
            previewUrl: url,
            fileName: file.name,
            file,
            is360,
            label: /^Photo \d+$/.test(p.label) ? file.name.replace(/\.[^/.]+$/, '') : p.label,
          }
        : p
    );
    updateTour({ uploadedPhotos: nextPhotos });
  };

  const handleSpotNewPhotoUploadWeb = async (spotIdx: number, file: File | undefined) => {
    if (!file) return;
    const { url, is360 } = await readWebImageFile(file);
    const nextPhotos = [...uploadedPhotos];
    let targetLibIdx = nextPhotos.findIndex((p) => !p.previewUrl);
    const newPhoto: DraftTourPhoto = {
      localId: `photo-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      label: file.name.replace(/\.[^/.]+$/, ''),
      previewUrl: url,
      fileName: file.name,
      file,
      is360,
    };
    if (targetLibIdx === -1) {
      nextPhotos.push(newPhoto);
      targetLibIdx = nextPhotos.length - 1;
    } else {
      nextPhotos[targetLibIdx] = newPhoto;
    }

    const nextSpots = tourSpots.map((s, idx) =>
      idx === spotIdx ? { ...s, photoLocalId: newPhoto.localId, is360 } : s
    );
    setPendingPhotoIdx(null);
    updateTour({ uploadedPhotos: nextPhotos, tourSpots: nextSpots, activeSpotIdx: spotIdx });
    setYaw(0);
    setPanProgress(0);
  };

  const assignUploadedPhotoToSpot = (spotIdx: number, photoLocalId: string) => {
    const chosen = uploadedPhotos.find((p) => p.localId === photoLocalId);
    if (!chosen) return;
    const nextSpots = tourSpots.map((s, idx) =>
      idx === spotIdx ? { ...s, photoLocalId: chosen.localId, is360: chosen.is360 } : s
    );
    setPendingPhotoIdx(null);
    updateTour({ tourSpots: nextSpots, activeSpotIdx: spotIdx });
    setYaw(0);
    setPanProgress(0);
  };

  const movePhotoOrder = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || toIdx < 0 || toIdx >= uploadedPhotos.length) return;
    const next = [...uploadedPhotos];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    updateTour({ uploadedPhotos: next });
  };

  const clearUploadedPhoto = (photoIdx: number) => {
    const removed = uploadedPhotos[photoIdx];
    if (!removed) return;
    const nextPhotos =
      uploadedPhotos.length > 1
        ? uploadedPhotos.filter((_, idx) => idx !== photoIdx)
        : [{ ...removed, label: 'Photo 1', previewUrl: null, fileName: '', file: null }];

    const nextSpots = tourSpots.map((s) =>
      s.photoLocalId === removed.localId ? { ...s, photoLocalId: null } : s
    );
    updateTour({ uploadedPhotos: nextPhotos, tourSpots: nextSpots });
  };

  const toggleMode = (is360: boolean) => {
    const nextSpots = tourSpots.map((s, idx) =>
      idx === activeSpotIdx ? { ...s, is360 } : s
    );
    const nextPhotos = currentPhoto
      ? uploadedPhotos.map((p) => (p.localId === currentPhoto.localId ? { ...p, is360 } : p))
      : uploadedPhotos;
    updateTour({ tourSpots: nextSpots, uploadedPhotos: nextPhotos });
    setYaw(0);
    setPanProgress(0);
  };

  const moveDirection = (dir: TourDirection, customSpots?: DraftTourSpot[]) => {
    const spotsRef = customSpots || tourSpots;
    const spot = spotsRef[activeSpotIdx];
    const targetId = spot?.links?.[dir];
    if (!spot || !targetId) return;
    const targetIdx = spotsRef.findIndex((s) => s.localId === targetId);
    if (targetIdx === -1) return;
    const targetSpot = spotsRef[targetIdx];
    updateTour({
      tourSpots: spotsRef,
      activeSpotIdx: targetIdx,
      recordedMoves: [
        ...recordedMoves,
        { fromLabel: spot.label, dir, toLabel: targetSpot.label },
      ],
    });
    setYaw(0);
    setPanProgress(0);
  };

  const linkBidirectional = (
    spotsList: DraftTourSpot[],
    fromIdx: number,
    dir: TourDirection,
    targetId: string
  ) => {
    const opp = OPPOSITE_DIR[dir];
    const fromId = spotsList[fromIdx].localId;
    return spotsList.map((s, idx) => {
      if (idx === fromIdx) {
        return { ...s, links: { ...s.links, [dir]: targetId } };
      }
      if (s.localId === targetId && opp && !s.links[opp]) {
        return { ...s, links: { ...s.links, [opp]: fromId } };
      }
      return s;
    });
  };

  const handleLinkUploadedPhotoInDir = (dir: TourDirection, photoLocalId: string) => {
    const photo = uploadedPhotos.find((p) => p.localId === photoLocalId);
    if (!photo) return;
    let nextSpots = [...tourSpots];
    let target = nextSpots.find(
      (s, idx) => idx !== activeSpotIdx && s.photoLocalId === photo.localId
    );
    if (!target) {
      target = {
        localId: `spot-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        label: photo.label || `Spot ${nextSpots.length + 1}`,
        photoLocalId: photo.localId,
        is360: photo.is360,
        links: {},
      };
      nextSpots.push(target);
    }
    nextSpots = linkBidirectional(nextSpots, activeSpotIdx, dir, target.localId);
    setPendingDirPick(null);
    setEditLinksMode(false);
    moveDirection(dir, nextSpots);
  };

  const handleLinkExistingSpot = (dir: TourDirection, targetLocalId: string) => {
    const nextSpots = linkBidirectional([...tourSpots], activeSpotIdx, dir, targetLocalId);
    setPendingDirPick(null);
    setEditLinksMode(false);
    moveDirection(dir, nextSpots);
  };

  const handleCreateNewStopInDir = async () => {
    const cleanName = newSpotName.trim();
    if (!cleanName || !pendingDirPick) return;
    const dir = pendingDirPick;
    let nextPhotos = [...uploadedPhotos];
    let newPhotoId: string | null = null;
    let newIs360 = true;

    if (newSpotFile && Platform.OS === 'web') {
      const parsed = await readWebImageFile(newSpotFile);
      newIs360 = parsed.is360;
      const newPhoto: DraftTourPhoto = {
        localId: `photo-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        label: cleanName,
        previewUrl: parsed.url,
        fileName: newSpotFile.name,
        file: newSpotFile,
        is360: parsed.is360,
      };
      const emptyIdx = nextPhotos.findIndex((p) => !p.previewUrl);
      if (emptyIdx !== -1) {
        nextPhotos[emptyIdx] = newPhoto;
      } else {
        nextPhotos.push(newPhoto);
      }
      newPhotoId = newPhoto.localId;
    }

    let nextSpots = [...tourSpots];
    const newStop: DraftTourSpot = {
      localId: `spot-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      label: cleanName,
      photoLocalId: newPhotoId,
      is360: newIs360,
      links: {},
    };
    nextSpots.push(newStop);
    nextSpots = linkBidirectional(nextSpots, activeSpotIdx, dir, newStop.localId);

    const targetIdx = nextSpots.length - 1;
    const fromSpot = nextSpots[activeSpotIdx];
    updateTour({
      uploadedPhotos: nextPhotos,
      tourSpots: nextSpots,
      activeSpotIdx: targetIdx,
      recordedMoves: [
        ...recordedMoves,
        { fromLabel: fromSpot.label, dir, toLabel: newStop.label },
      ],
    });
    setPendingDirPick(null);
    setEditLinksMode(false);
    setNewSpotName('');
    setNewSpotFile(null);
    setYaw(0);
    setPanProgress(0);
  };

  if (Platform.OS !== 'web') {
    return (
      <View className="flex-1 bg-[#f7f8f4] p-5">
        <Pressable
          onPress={onBack}
          className="mb-4 self-start rounded-full border border-[#e7ebe4] bg-white px-4 py-2"
        >
          <Text className="text-xs font-bold text-[#15382f]">← Save & Back to Plots</Text>
        </Pressable>
        <Text className="text-lg font-bold text-[#15382f]">
          360° Tour Studio ({plotLabel})
        </Text>
        <Text className="mt-2 text-xs text-[#5c6b62]">
          Use the web admin dashboard to upload & link 360° panoramic tours for each plot.
        </Text>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48 }} className="flex-1 bg-[#f7f8f4]">
      <View className="mx-auto w-full max-w-5xl space-y-4">
        {/* Header */}
        <View className="flex-row flex-wrap items-center justify-between gap-3">
          <View>
            <Text className="text-[10px] font-bold uppercase tracking-[1.8px] text-[#b69d68]">
              VIRTUAL PLOT TOUR STUDIO · {plotLabel.toUpperCase()}
            </Text>
            <Text className="mt-1 text-2xl font-bold text-[#15382f]">
              360° & Panoramic Plot Tour
            </Text>
          </View>
          <View className="flex-row items-center gap-2">
            <Pressable
              onPress={onBack}
              className="rounded-xl border border-[#15382f] bg-white px-4 py-2.5"
            >
              <Text className="text-xs font-bold text-[#15382f]">← Save & Back to Plots</Text>
            </Pressable>
            <label className="cursor-pointer rounded-xl bg-[#15382f] px-4 py-2.5 text-xs font-bold text-white">
              + Batch Upload Photos
              <input
                type="file"
                multiple
                accept="image/*"
                onChange={(e) => handleBatchUploadWeb(e.target.files)}
                style={{ display: 'none' }}
              />
            </label>
          </View>
        </View>

        {/* 1. Uploaded Photos Grid (on top, drag-and-drop between cards with black parting bar) */}
        <View className="rounded-xl border border-[#e7ebe4] bg-white p-4">
          <View className="mb-3 flex-row flex-wrap items-center justify-between gap-2">
            <Text className="text-xs font-bold text-[#15382f]">
              Uploaded Photos ({uploadedPhotos.length}) — Drag between cards to arrange 1st, 2nd, 3rd...
            </Text>
            <Text className="text-xs text-[#5c6b62]">
              Click any photo to view it in the preview below
            </Text>
          </View>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {uploadedPhotos.map((p, idx) => {
              const isActive = currentPhoto?.localId === p.localId;
              const shiftLeft =
                hoverIdx !== null &&
                ((insertSide === 'left' && idx === hoverIdx - 1) ||
                  (insertSide === 'right' && idx === hoverIdx));
              const shiftRight =
                hoverIdx !== null &&
                ((insertSide === 'left' && idx === hoverIdx) ||
                  (insertSide === 'right' && idx === hoverIdx + 1));
              const showLeftBar = hoverIdx === idx && insertSide === 'left';
              const showRightBar = hoverIdx === idx && insertSide === 'right';

              return (
                <div
                  key={p.localId}
                  draggable
                  onDragStart={() => setDragIdx(idx)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragIdx === null || dragIdx === idx) return;
                    const rect = e.currentTarget.getBoundingClientRect();
                    setHoverIdx(idx);
                    setInsertSide(e.clientX < rect.left + rect.width / 2 ? 'left' : 'right');
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragIdx !== null && dragIdx !== idx) {
                      let targetIdx = insertSide === 'right' ? idx + 1 : idx;
                      if (dragIdx < targetIdx) targetIdx -= 1;
                      movePhotoOrder(dragIdx, targetIdx);
                    }
                    setDragIdx(null);
                    setHoverIdx(null);
                  }}
                  onDragEnd={() => {
                    setDragIdx(null);
                    setHoverIdx(null);
                  }}
                  style={{
                    transform: shiftLeft
                      ? 'translateX(-8px)'
                      : shiftRight
                      ? 'translateX(8px)'
                      : 'translateX(0)',
                    opacity: dragIdx === idx ? 0.45 : 1,
                    transition: 'transform 180ms ease-out',
                  }}
                  className={`relative rounded-xl border bg-[#fbfcfa] text-xs cursor-grab ${
                    isActive ? 'border-[#15382f] ring-2 ring-[#15382f]/20' : 'border-[#e7ebe4]'
                  }`}
                >
                  {showLeftBar && (
                    <div className="pointer-events-none absolute -left-2 top-1 bottom-1 z-20 w-1 rounded-full bg-black" />
                  )}
                  {showRightBar && (
                    <div className="pointer-events-none absolute -right-2 top-1 bottom-1 z-20 w-1 rounded-full bg-black" />
                  )}

                  <div
                    onClick={() => {
                      if (!p.previewUrl) return;
                      const existingIdx = tourSpots.findIndex((s) => s.photoLocalId === p.localId);
                      if (existingIdx !== -1) {
                        updateTour({ activeSpotIdx: existingIdx });
                      } else {
                        assignUploadedPhotoToSpot(activeSpotIdx, p.localId);
                      }
                    }}
                    className="relative h-24 cursor-pointer overflow-hidden rounded-t-xl bg-[#eaf0e8] flex items-center justify-center"
                  >
                    {p.previewUrl ? (
                      <img
                        src={p.previewUrl}
                        alt={p.label}
                        className="h-full w-full object-cover pointer-events-none"
                      />
                    ) : (
                      <span className="text-[11px] font-semibold text-[#5c6b62]">No photo yet</span>
                    )}
                    <span
                      className={`absolute top-1.5 left-1.5 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        isActive ? 'bg-[#c6ad78] text-[#15382f]' : 'bg-black/60 text-white'
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    <span className="absolute top-1.5 right-1.5 rounded bg-black/60 px-1.5 py-0.5 text-[10px] font-bold text-white">
                      {p.is360 ? '360°' : 'Start→End'}
                    </span>
                  </div>

                  <div className="space-y-2 p-2.5">
                    <input
                      value={p.label}
                      onChange={(e) => {
                        const val = e.target.value;
                        updateTour({
                          uploadedPhotos: uploadedPhotos.map((item, i) =>
                            i === idx ? { ...item, label: val } : item
                          ),
                        });
                      }}
                      className="w-full rounded-lg border border-[#dce3da] bg-white px-2 py-1 font-bold text-[#15382f]"
                      placeholder="Photo label"
                    />
                    <div className="flex items-center justify-between gap-1 text-[11px]">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => movePhotoOrder(idx, idx - 1)}
                          className="rounded border border-[#dce3da] bg-white px-1.5 py-0.5 font-bold disabled:opacity-35"
                        >
                          ←
                        </button>
                        <button
                          type="button"
                          disabled={idx === uploadedPhotos.length - 1}
                          onClick={() => movePhotoOrder(idx, idx + 1)}
                          className="rounded border border-[#dce3da] bg-white px-1.5 py-0.5 font-bold disabled:opacity-35"
                        >
                          →
                        </button>
                      </div>
                      <label className="cursor-pointer font-bold text-[#15382f] underline">
                        {p.previewUrl ? 'Replace' : 'Upload'}
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleReplaceLibraryPhotoWeb(idx, e.target.files?.[0])}
                          style={{ display: 'none' }}
                        />
                      </label>
                      {p.previewUrl && (
                        <button
                          type="button"
                          onClick={() => clearUploadedPhoto(idx)}
                          className="font-semibold text-[#9b2226]"
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </View>

        {/* 2. Interactive 360° / Start-to-End Preview & Direction Recorder */}
        <div className="relative overflow-hidden rounded-2xl border border-[#b4c5ae] bg-[#0f241e] select-none">
          {/* Top HUD */}
          <div className="pointer-events-none absolute top-3 left-3 right-3 z-10 flex flex-wrap items-center justify-between gap-2">
            <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
              {tourSpots.map((s, idx) => {
                const hasImg = uploadedPhotos.some(
                  (p) => p.localId === s.photoLocalId && p.previewUrl
                );
                return (
                  <button
                    key={s.localId}
                    type="button"
                    onClick={() => {
                      updateTour({ activeSpotIdx: idx });
                      setYaw(0);
                      setPanProgress(0);
                    }}
                    className={`rounded-full border px-3 py-1 text-xs font-bold ${
                      idx === activeSpotIdx
                        ? 'border-[#c6ad78] bg-[#c6ad78] text-[#15382f]'
                        : 'border-white/25 bg-black/55 text-white'
                    }`}
                  >
                    {idx + 1}. {s.label} {hasImg ? '✓' : ''}
                  </button>
                );
              })}
            </div>

            <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
              <div className="inline-flex rounded-full border border-white/20 bg-black/65 p-0.5 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => toggleMode(true)}
                  className={`rounded-full px-2.5 py-0.5 ${
                    is360Mode ? 'bg-[#c6ad78] text-[#15382f]' : 'text-white/80'
                  }`}
                >
                  360° Loop
                </button>
                <button
                  type="button"
                  onClick={() => toggleMode(false)}
                  className={`rounded-full px-2.5 py-0.5 ${
                    !is360Mode ? 'bg-[#c6ad78] text-[#15382f]' : 'text-white/80'
                  }`}
                >
                  Start → End
                </button>
              </div>
              <span className="rounded-full border border-white/20 bg-black/60 px-2.5 py-1 font-mono text-xs text-white">
                {is360Mode ? `${Math.round(yaw)}°` : `Pan ${Math.round(panProgress * 100)}%`}
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.8, Number((z - 0.2).toFixed(2))))}
                className="rounded-lg border border-white/20 bg-black/60 px-2.5 py-1 text-xs font-bold text-white"
              >
                −
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2.4, Number((z + 0.2).toFixed(2))))}
                className="rounded-lg border border-white/20 bg-black/60 px-2.5 py-1 text-xs font-bold text-white"
              >
                +
              </button>
              <button
                type="button"
                onClick={() => {
                  setYaw(0);
                  setPitch(0);
                  setPanProgress(0);
                  setZoom(1);
                }}
                className="rounded-lg border border-white/20 bg-black/60 px-2.5 py-1 text-xs font-semibold text-white"
              >
                Reset
              </button>
            </div>
          </div>

          <PlotPanoramaCanvas
            imageUrl={currentPhoto?.previewUrl || null}
            is360={is360Mode}
            yaw={yaw}
            pitch={pitch}
            panProgress={panProgress}
            zoom={zoom}
            onChangeYaw={setYaw}
            onChangePan={setPanProgress}
            onChangePitch={setPitch}
            onChangeZoom={setZoom}
            height={420}
          />

          {/* Centered Dropzone when current spot has no photo */}
          {!currentPhoto && !pendingDirPick && pendingPhotoIdx === null && (
            <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-4">
              <label className="pointer-events-auto w-full max-w-sm cursor-pointer space-y-2 rounded-2xl border-2 border-dashed border-[#c6ad78] bg-black/65 p-6 text-center text-white">
                <div className="text-xs font-bold uppercase tracking-wider text-[#c6ad78]">
                  Spot #{activeSpotIdx + 1}: {currentSpot?.label}
                </div>
                <div className="text-sm font-bold">Drop photo here or click to upload</div>
                <div className="pt-1">
                  <span className="inline-block rounded-xl bg-[#c6ad78] px-4 py-2 text-xs font-bold text-[#15382f]">
                    Choose Photo
                  </span>
                </div>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleSpotNewPhotoUploadWeb(activeSpotIdx, e.target.files?.[0])}
                  style={{ display: 'none' }}
                />
              </label>
            </div>
          )}

          {/* Direction Modal */}
          {pendingDirPick && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/55 p-4">
              <div className="max-h-[385px] w-full max-w-md space-y-3 overflow-y-auto rounded-2xl bg-white p-4 text-xs text-[#18342e] shadow-xl">
                <div className="flex items-center justify-between">
                  <div className="text-sm font-bold text-[#15382f]">
                    Direction{' '}
                    <span className="mx-0.5 rounded bg-[#c6ad78] px-2 py-0.5 text-[#15382f]">
                      {DIR_ICONS[pendingDirPick]}
                    </span>{' '}
                    from {currentSpot?.label}
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingDirPick(null)}
                    className="px-2 py-0.5 font-bold text-[#5c6b62]"
                  >
                    ✕
                  </button>
                </div>

                {uploadedPhotos.some((p) => p.previewUrl) && (
                  <div className="space-y-1.5">
                    <div className="font-bold text-[#15382f]">Choose from uploaded images:</div>
                    <div className="grid max-h-36 grid-cols-2 gap-1.5 overflow-y-auto">
                      {uploadedPhotos.map((p, pIdx) =>
                        !p.previewUrl ? null : (
                          <button
                            key={p.localId}
                            type="button"
                            onClick={() => handleLinkUploadedPhotoInDir(pendingDirPick, p.localId)}
                            className="flex items-center gap-2 rounded-xl border border-[#dce3da] p-1.5 text-left hover:border-[#15382f] hover:bg-[#eaf0e8]"
                          >
                            <img
                              src={p.previewUrl}
                              alt={p.label}
                              className="h-8 w-10 shrink-0 rounded-lg object-cover"
                            />
                            <div className="min-w-0">
                              <div className="truncate font-bold text-[#15382f]">
                                #{pIdx + 1} {p.label}
                              </div>
                              <div className="truncate text-[10px] text-[#5c6b62]">{p.fileName}</div>
                            </div>
                          </button>
                        )
                      )}
                    </div>
                  </div>
                )}

                {tourSpots.length > 1 && (
                  <div className="space-y-1.5 border-t border-[#e7ebe4] pt-2">
                    <div className="font-bold text-[#15382f]">Or select an existing stop:</div>
                    <div className="grid max-h-28 grid-cols-2 gap-1.5 overflow-y-auto">
                      {tourSpots.map((opt, oIdx) =>
                        oIdx === activeSpotIdx ? null : (
                          <button
                            key={opt.localId}
                            type="button"
                            onClick={() => handleLinkExistingSpot(pendingDirPick, opt.localId)}
                            className="rounded-xl border border-[#dce3da] px-2.5 py-2 text-left font-bold text-[#15382f] hover:bg-[#eaf0e8]"
                          >
                            #{oIdx + 1} {opt.label}
                          </button>
                        )
                      )}
                    </div>
                  </div>
                )}

                <div className="space-y-2 border-t border-[#e7ebe4] pt-2">
                  <div className="font-bold text-[#15382f]">Or create & upload a new stop:</div>
                  <TextInput
                    value={newSpotName}
                    onChangeText={setNewSpotName}
                    placeholder="New spot name (e.g. Back Corner)"
                    className="rounded-xl border border-[#dce3da] bg-[#fbfcfa] px-3 py-2 text-xs font-semibold text-[#15382f]"
                  />
                  <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-dashed border-[#b4c5ae] bg-[#f7f8f4] px-3 py-2">
                    <span className="truncate text-[#5c6b62]">
                      {newSpotFile ? newSpotFile.name : 'Upload photo for new stop (optional)'}
                    </span>
                    <span className="shrink-0 rounded-lg border border-[#15382f] bg-white px-2.5 py-1 font-bold text-[#15382f]">
                      Browse
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => setNewSpotFile(e.target.files?.[0] || null)}
                      style={{ display: 'none' }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={handleCreateNewStopInDir}
                    className="w-full rounded-xl bg-[#15382f] py-2 font-bold text-white"
                  >
                    Create, Record & Go →
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Change Photo Modal */}
          {pendingPhotoIdx !== null && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/55 p-4">
              <div className="max-h-[385px] w-full max-w-md space-y-3 overflow-y-auto rounded-2xl bg-white p-4 text-xs text-[#18342e] shadow-xl">
                <div className="flex items-center justify-between">
                  <div className="text-sm font-bold text-[#15382f]">
                    Select Photo for #{pendingPhotoIdx + 1} {tourSpots[pendingPhotoIdx]?.label}
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingPhotoIdx(null)}
                    className="px-2 py-0.5 font-bold text-[#5c6b62]"
                  >
                    ✕
                  </button>
                </div>
                {uploadedPhotos.some((p) => p.previewUrl) && (
                  <div className="grid max-h-40 grid-cols-2 gap-1.5 overflow-y-auto">
                    {uploadedPhotos.map((p, pIdx) =>
                      !p.previewUrl ? null : (
                        <button
                          key={p.localId}
                          type="button"
                          onClick={() => assignUploadedPhotoToSpot(pendingPhotoIdx, p.localId)}
                          className="flex items-center gap-2 rounded-xl border border-[#dce3da] p-1.5 text-left hover:border-[#15382f] hover:bg-[#eaf0e8]"
                        >
                          <img
                            src={p.previewUrl}
                            alt={p.label}
                            className="h-8 w-10 shrink-0 rounded-lg object-cover"
                          />
                          <div className="min-w-0">
                            <div className="truncate font-bold text-[#15382f]">
                              #{pIdx + 1} {p.label}
                            </div>
                            <div className="truncate text-[10px] text-[#5c6b62]">{p.fileName}</div>
                          </div>
                        </button>
                      )
                    )}
                  </div>
                )}
                <label className="flex cursor-pointer items-center justify-center rounded-xl bg-[#15382f] px-4 py-2.5 font-bold text-white">
                  Choose New Photo from Device
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) =>
                      handleSpotNewPhotoUploadWeb(pendingPhotoIdx, e.target.files?.[0])
                    }
                    style={{ display: 'none' }}
                  />
                </label>
              </div>
            </div>
          )}

          {/* Bottom Controls Overlay */}
          <div className="pointer-events-none absolute bottom-3 left-3 right-3 z-10 flex flex-wrap items-end justify-between gap-3">
            <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-xl border border-white/20 bg-black/60 px-3 py-1.5 text-xs text-white">
              <span className="font-bold text-[#c6ad78]">
                #{activeSpotIdx + 1} {currentSpot?.label}
              </span>
              <span className="text-white/75">
                {currentPhoto ? currentPhoto.fileName : 'No photo yet'}
              </span>
              <button
                type="button"
                onClick={() => setPendingPhotoIdx(activeSpotIdx)}
                className="rounded-lg bg-[#c6ad78] px-2.5 py-1 text-[11px] font-bold text-[#15382f]"
              >
                {currentPhoto ? 'Change Photo' : 'Upload Photo'}
              </button>
            </div>

            <div className="pointer-events-auto flex items-end gap-2.5">
              <div className="flex flex-col items-center gap-1 rounded-2xl border border-white/20 bg-black/55 p-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-white/70">
                  Look
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      is360Mode
                        ? setYaw((y) => ((y - 45) % 360 + 360) % 360)
                        : setPanProgress((p) => Math.max(0, p - 0.2))
                    }
                    className="rounded-lg bg-white/15 px-2.5 py-1.5 text-xs font-bold text-white"
                  >
                    ⟲ Left
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      is360Mode
                        ? setYaw((y) => (y + 45) % 360)
                        : setPanProgress((p) => Math.min(1, p + 0.2))
                    }
                    className="rounded-lg bg-white/15 px-2.5 py-1.5 text-xs font-bold text-white"
                  >
                    Right ⟳
                  </button>
                </div>
              </div>

              <div className="flex flex-col items-center gap-1 rounded-2xl border border-white/20 bg-black/60 p-2">
                <div className="flex w-full items-center justify-between gap-2 px-0.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#c6ad78]">
                    {editLinksMode ? 'Edit Links' : 'Move / Record'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setEditLinksMode((v) => !v)}
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                      editLinksMode ? 'bg-[#c6ad78] text-[#15382f]' : 'bg-white/15 text-white/80'
                    }`}
                  >
                    {editLinksMode ? 'Done' : '✎ Edit'}
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {DIR_GRID.map((cell) => {
                    if (cell === 'center') {
                      return (
                        <div
                          key="center"
                          className="flex h-8 w-9 items-center justify-center rounded-lg bg-white/10 text-[10px] font-bold text-[#c6ad78]"
                        >
                          #{activeSpotIdx + 1}
                        </div>
                      );
                    }
                    const targetId = currentSpot?.links?.[cell];
                    const targetSpot = targetId
                      ? tourSpots.find((s) => s.localId === targetId)
                      : null;
                    return (
                      <button
                        key={cell}
                        type="button"
                        onClick={() => {
                          if (targetSpot && !editLinksMode) {
                            moveDirection(cell);
                          } else {
                            setPendingDirPick(cell);
                          }
                        }}
                        title={
                          targetSpot
                            ? `Move ${DIR_ICONS[cell]} to ${targetSpot.label}`
                            : `Click to record ${DIR_ICONS[cell]}`
                        }
                        className={`flex h-8 w-9 items-center justify-center rounded-lg text-sm font-bold ${
                          targetSpot
                            ? 'bg-[#c6ad78] text-[#15382f]'
                            : 'border border-dashed border-white/35 bg-white/15 text-white/75'
                        }`}
                      >
                        {DIR_ICONS[cell]}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Recorded Path Summary */}
        <View className="rounded-xl border border-[#e7ebe4] bg-white p-3.5">
          <Text className="mb-1.5 text-xs font-bold text-[#15382f]">
            Recorded Tour Path ({recordedMoves.length})
          </Text>
          {recordedMoves.length ? (
            <View className="flex-row flex-wrap gap-1.5">
              {recordedMoves.map((m, idx) => (
                <View
                  key={`${m.fromLabel}-${m.dir}-${idx}`}
                  className="flex-row items-center gap-1.5 rounded-lg border border-[#dce3da] bg-[#f7f8f4] px-2.5 py-1"
                >
                  <Text className="text-xs font-semibold text-[#15382f]">{m.fromLabel}</Text>
                  <Text className="rounded bg-[#c6ad78] px-1.5 py-0.5 text-xs font-bold text-[#15382f]">
                    {DIR_ICONS[m.dir]}
                  </Text>
                  <Text className="text-xs font-semibold text-[#15382f]">{m.toLabel}</Text>
                </View>
              ))}
            </View>
          ) : (
            <Text className="text-xs text-[#5c6b62]">
              Click any dashed direction button in the preview above to link or create the next stop.
            </Text>
          )}
        </View>
      </View>
    </ScrollView>
  );
}
