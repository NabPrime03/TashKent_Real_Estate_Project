import React, { useEffect, useRef } from 'react';
import { Image, Platform, Text, View } from 'react-native';

interface PlotPanoramaCanvasProps {
  imageUrl: string | null;
  is360: boolean;
  yaw: number;
  pitch: number;
  panProgress: number;
  zoom: number;
  onChangeYaw: (nextYaw: number) => void;
  onChangePan: (nextPan: number) => void;
  onChangePitch: (nextPitch: number) => void;
  onChangeZoom: (nextZoom: number) => void;
  height?: number;
  emptyLabel?: string;
}

export function PlotPanoramaCanvas({
  imageUrl,
  is360,
  yaw,
  pitch,
  panProgress,
  zoom,
  onChangeYaw,
  onChangePan,
  onChangePitch,
  onChangeZoom,
  height = 420,
  emptyLabel = 'No photo uploaded for this spot yet',
}: PlotPanoramaCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const draggingRef = useRef(false);
  const lastPosRef = useRef({ x: 0, y: 0 });
  const zoomRef = useRef(zoom);
  const onChangeZoomRef = useRef(onChangeZoom);
  zoomRef.current = zoom;
  onChangeZoomRef.current = onChangeZoom;

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onNativeWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const delta = e.deltaY < 0 ? 0.15 : -0.15;
      onChangeZoomRef.current(
        Math.max(0.8, Math.min(2.4, Number((zoomRef.current + delta).toFixed(2))))
      );
    };
    canvas.addEventListener('wheel', onNativeWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onNativeWheel);
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    if (!imageUrl) {
      imgRef.current = null;
      return;
    }
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      imgRef.current = img;
      drawCanvas();
    };
    img.src = imageUrl;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imageUrl]);

  const drawCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(320, Math.floor(rect.width));
    const h = Math.max(240, Math.floor(rect.height));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = imgRef.current;
    if (img && img.complete && (img.naturalWidth || img.width) > 0) {
      const iw = img.naturalWidth || img.width;
      const ih = img.naturalHeight || img.height;
      ctx.clearRect(0, 0, w, h);

      if (!is360) {
        if (zoom < 1) {
          const fitScale = Math.min(w / iw, h / ih) * zoom;
          const drawW = iw * fitScale;
          const drawH = ih * fitScale;
          ctx.drawImage(img, 0, 0, iw, ih, (w - drawW) / 2, (h - drawH) / 2, drawW, drawH);
          return;
        }
        const srcH = Math.min(ih, ih / zoom);
        const idealSrcW = srcH * (w / h);
        const srcW = Math.min(iw, idealSrcW);
        const maxX = Math.max(0, iw - srcW);
        const srcX = panProgress * maxX;
        const maxY = Math.max(0, ih - srcH);
        const srcY = Math.max(0, Math.min(maxY, ((35 - pitch) / 70) * maxY));

        if (idealSrcW > iw) {
          const drawW = Math.min(w, h * (iw / srcH));
          const dstX = (w - drawW) / 2;
          ctx.drawImage(img, 0, srcY, iw, srcH, dstX, 0, drawW, h);
        } else {
          ctx.drawImage(img, srcX, srcY, srcW, srcH, 0, 0, w, h);
        }
        return;
      }

      const fovFraction = Math.min(1, 0.34 / zoom);
      const srcW = iw * fovFraction;
      const srcH = Math.min(ih, ih / zoom);
      const srcX = ((yaw / 360) * iw) % iw;
      const maxY = Math.max(0, ih - srcH);
      const srcY = Math.max(0, Math.min(maxY, ((35 - pitch) / 70) * maxY));

      if (srcX + srcW <= iw) {
        ctx.drawImage(img, srcX, srcY, srcW, srcH, 0, 0, w, h);
      } else {
        const firstW = iw - srcX;
        const secondW = srcW - firstW;
        const dstFirstW = (firstW / srcW) * w;
        ctx.drawImage(img, srcX, srcY, firstW, srcH, 0, 0, dstFirstW, h);
        ctx.drawImage(img, 0, srcY, secondW, srcH, dstFirstW, 0, w - dstFirstW, h);
      }
      return;
    }

    // Procedural fallback background when no image is loaded
    const horizonY = h * 0.52 + (pitch / 35) * (h * 0.18);
    const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
    skyGrad.addColorStop(0, '#1c4a3e');
    skyGrad.addColorStop(1, '#a7c4b5');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, horizonY);

    const groundGrad = ctx.createLinearGradient(0, horizonY, 0, h);
    groundGrad.addColorStop(0, '#6d8c54');
    groundGrad.addColorStop(1, '#2f4a28');
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, horizonY, w, h - horizonY);
  };

  useEffect(() => {
    if (Platform.OS === 'web') {
      drawCanvas();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [yaw, pitch, panProgress, zoom, is360, imageUrl]);

  if (Platform.OS !== 'web') {
    return (
      <View style={{ height }} className="w-full items-center justify-center bg-[#0f241e]">
        {imageUrl ? (
          <Image source={{ uri: imageUrl }} className="h-full w-full" resizeMode="cover" />
        ) : (
          <Text className="px-4 text-center text-xs font-semibold text-white/80">
            {emptyLabel}
          </Text>
        )}
      </View>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      style={{ width: '100%', height, display: 'block', cursor: 'grab', touchAction: 'none' }}
      onMouseDown={(e) => {
        draggingRef.current = true;
        lastPosRef.current = { x: e.clientX, y: e.clientY };
      }}
      onMouseMove={(e) => {
        if (!draggingRef.current) return;
        const dx = e.clientX - lastPosRef.current.x;
        const dy = e.clientY - lastPosRef.current.y;
        lastPosRef.current = { x: e.clientX, y: e.clientY };
        if (!is360) {
          onChangePan(Math.max(0, Math.min(1, panProgress - dx / 420)));
        } else {
          onChangeYaw(((yaw - dx * 0.28) % 360 + 360) % 360);
        }
        onChangePitch(Math.max(-35, Math.min(35, pitch + dy * 0.18)));
      }}
      onMouseUp={() => {
        draggingRef.current = false;
      }}
      onMouseLeave={() => {
        draggingRef.current = false;
      }}
    />
  );
}
