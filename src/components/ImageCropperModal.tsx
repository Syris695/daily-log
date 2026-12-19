import React, { useCallback, useEffect, useRef, useState } from 'react';
import { X, ZoomIn, ZoomOut } from 'lucide-react';

export type CropMode = 'avatar' | 'background';

interface ImageCropperModalProps {
  file: File | null;
  mode: CropMode;
  onCancel: () => void;
  onApply: (dataUrl: string) => void;
  onError: (message: string) => void;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 3;
const JPEG_QUALITY = 0.8;
const MAX_AVATAR_PX = 512;
const MAX_BACKGROUND_WIDTH = 1280;

export const ImageCropperModal: React.FC<ImageCropperModalProps> = ({
  file,
  mode,
  onCancel,
  onApply,
  onError,
}) => {
  const [imageEl, setImageEl] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [frameSize, setFrameSize] = useState({
    width: mode === 'avatar' ? 280 : 320,
    height: mode === 'avatar' ? 280 : Math.round(320 / 3),
  });

  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchDistRef = useRef<number | null>(null);

  // Load selected image file
  useEffect(() => {
    if (!file) {
      setImageEl(null);
      return;
    }

    if (!file.type.startsWith('image/')) {
      onError('Invalid image');
      onCancel();
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    let cancelled = false;

    img.onload = () => {
      if (cancelled) {
        URL.revokeObjectURL(objectUrl);
        return;
      }
      const nw = img.naturalWidth || img.width;
      const nh = img.naturalHeight || img.height;
      if (!nw || !nh) {
        URL.revokeObjectURL(objectUrl);
        onError('Invalid image');
        onCancel();
        return;
      }
      setImageEl(img);
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      URL.revokeObjectURL(objectUrl);
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      if (!cancelled) {
        onError('Invalid image');
        onCancel();
      }
    };

    img.src = objectUrl;
    return () => {
      cancelled = true;
    };
  }, [file, onCancel, onError]);

  // Keep crop frame responsive to viewport width
  useEffect(() => {
    if (!file) return;
    const measure = () => {
      const containerW = stageRef.current?.clientWidth ?? Math.min(window.innerWidth - 48, 480);
      if (mode === 'avatar') {
        const size = Math.max(200, Math.min(containerW, 300));
        setFrameSize({ width: size, height: size });
      } else {
        const width = Math.max(240, Math.min(containerW, 480));
        const height = Math.max(80, Math.round(width / 3));
        setFrameSize({ width, height });
      }
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [file, mode]);

  // Escape key cancels crop
  useEffect(() => {
    if (!file) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [file, onCancel]);

  const clampOffset = useCallback(
    (nextX: number, nextY: number, nextZoom: number) => {
      if (!imageEl) return { x: 0, y: 0 };
      const nw = imageEl.naturalWidth || imageEl.width;
      const nh = imageEl.naturalHeight || imageEl.height;
      const baseScale = Math.max(frameSize.width / nw, frameSize.height / nh);
      const scale = baseScale * nextZoom;
      const dispW = nw * scale;
      const dispH = nh * scale;
      const maxX = Math.max(0, (dispW - frameSize.width) / 2);
      const maxY = Math.max(0, (dispH - frameSize.height) / 2);
      return {
        x: Math.max(-maxX, Math.min(maxX, nextX)),
        y: Math.max(-maxY, Math.min(maxY, nextY)),
      };
    },
    [imageEl, frameSize]
  );

  // Re-clamp offset when zoom or frame size changes
  useEffect(() => {
    setOffset((prev) => clampOffset(prev.x, prev.y, zoom));
  }, [zoom, frameSize, clampOffset]);

  // Draw live preview onto canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !imageEl) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(frameSize.width * dpr);
    canvas.height = Math.round(frameSize.height * dpr);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#0A0A0A';
    ctx.fillRect(0, 0, frameSize.width, frameSize.height);

    const nw = imageEl.naturalWidth || imageEl.width;
    const nh = imageEl.naturalHeight || imageEl.height;
    const baseScale = Math.max(frameSize.width / nw, frameSize.height / nh);
    const scale = baseScale * zoom;
    const dispW = nw * scale;
    const dispH = nh * scale;
    const imgLeft = (frameSize.width - dispW) / 2 + offset.x;
    const imgTop = (frameSize.height - dispH) / 2 + offset.y;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(imageEl, imgLeft, imgTop, dispW, dispH);
  }, [imageEl, frameSize, zoom, offset]);

  if (!file) return null;

  const getPinchDistance = (pts: Array<{ x: number; y: number }>) => {
    const dx = pts[0].x - pts[1].x;
    const dy = pts[0].y - pts[1].y;
    return Math.hypot(dx, dy);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 2) {
      pinchDistRef.current = getPinchDistance(Array.from(pointersRef.current.values()));
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const prevPoint = pointersRef.current.get(e.pointerId);
    if (!prevPoint) return;

    const currPoint = { x: e.clientX, y: e.clientY };
    pointersRef.current.set(e.pointerId, currPoint);

    if (pointersRef.current.size === 2) {
      const dist = getPinchDistance(Array.from(pointersRef.current.values()));
      if (pinchDistRef.current && pinchDistRef.current > 0) {
        const ratio = dist / pinchDistRef.current;
        setZoom((prevZoom) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, prevZoom * ratio)));
      }
      pinchDistRef.current = dist;
    } else if (pointersRef.current.size === 1) {
      const dx = currPoint.x - prevPoint.x;
      const dy = currPoint.y - prevPoint.y;
      setOffset((prev) => clampOffset(prev.x + dx, prev.y + dy, zoom));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchDistRef.current = null;
    }
  };

  const handleApply = () => {
    if (!imageEl) return;
    try {
      const nw = imageEl.naturalWidth || imageEl.width;
      const nh = imageEl.naturalHeight || imageEl.height;
      const baseScale = Math.max(frameSize.width / nw, frameSize.height / nh);
      const scale = baseScale * zoom;
      const dispW = nw * scale;
      const dispH = nh * scale;
      const imgLeft = (frameSize.width - dispW) / 2 + offset.x;
      const imgTop = (frameSize.height - dispH) / 2 + offset.y;

      const sx = Math.max(0, (0 - imgLeft) / scale);
      const sy = Math.max(0, (0 - imgTop) / scale);
      const sw = Math.min(nw - sx, frameSize.width / scale);
      const sh = Math.min(nh - sy, frameSize.height / scale);

      const outW =
        mode === 'avatar'
          ? Math.max(1, Math.min(MAX_AVATAR_PX, Math.round(sw)))
          : Math.max(1, Math.min(MAX_BACKGROUND_WIDTH, Math.round(sw)));
      const outH =
        mode === 'avatar' ? outW : Math.max(1, Math.round(outW / 3));

      const outCanvas = document.createElement('canvas');
      outCanvas.width = outW;
      outCanvas.height = outH;
      const ctx = outCanvas.getContext('2d');
      if (!ctx) {
        onError('Could not process image');
        return;
      }

      ctx.fillStyle = '#0A0A0A';
      ctx.fillRect(0, 0, outW, outH);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(imageEl, sx, sy, sw, sh, 0, 0, outW, outH);

      const dataUrl = outCanvas.toDataURL('image/jpeg', JPEG_QUALITY);
      onApply(dataUrl);
    } catch {
      onError('Could not process image');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'avatar' ? 'Crop profile photo' : 'Crop background image'}
      className="fixed inset-0 z-50 bg-black/90 flex flex-col justify-between p-4 sm:p-6"
    >
      {/* Header */}
      <div className="mx-auto w-full max-w-lg flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-[#FFFFFF]">
          {mode === 'avatar' ? 'Crop profile photo' : 'Crop background'}
        </h2>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Cancel crop"
          className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#FFFFFF] hover:bg-white/10 active:scale-[0.98] transition-all cursor-pointer"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      {/* Interactive crop stage */}
      <div
        ref={stageRef}
        className="mx-auto w-full max-w-lg flex-1 flex flex-col items-center justify-center gap-5 min-h-0"
      >
        {imageEl ? (
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{ width: frameSize.width, height: frameSize.height }}
            className="relative overflow-hidden rounded-xl bg-[#0A0A0A] border border-white/25 select-none cursor-grab active:cursor-grabbing touch-none"
          >
            <canvas
              ref={canvasRef}
              style={{ width: frameSize.width, height: frameSize.height }}
              className="block w-full h-full pointer-events-none"
            />
            {mode === 'avatar' ? (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-full border-2 border-white shadow-[0_0_0_9999px_rgba(0,0,0,0.58)]"
              />
            ) : (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-xl border-2 border-white/90"
              />
            )}
          </div>
        ) : (
          <p className="text-sm text-white/70">Loading image...</p>
        )}

        <p className="text-xs text-white/70 text-center">
          Drag to move · Pinch or slide to zoom
        </p>

        {/* Zoom slider */}
        <div className="w-full max-w-xs flex items-center gap-3">
          <ZoomOut className="w-4 h-4 text-white/70 shrink-0" aria-hidden="true" />
          <input
            type="range"
            min={MIN_ZOOM}
            max={MAX_ZOOM}
            step={0.01}
            value={zoom}
            aria-label="Zoom"
            onChange={(e) => setZoom(Number(e.target.value))}
            className="flex-1 h-11 accent-white cursor-pointer"
          />
          <ZoomIn className="w-4 h-4 text-white/70 shrink-0" aria-hidden="true" />
        </div>
      </div>

      {/* Bottom buttons */}
      <div className="mx-auto w-full max-w-lg grid grid-cols-2 gap-3 pt-4">
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[48px] px-4 rounded-2xl border border-white/25 bg-transparent text-sm font-medium text-[#FFFFFF] hover:bg-white/10 active:scale-[0.99] transition-all cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={!imageEl}
          onClick={handleApply}
          className="min-h-[48px] px-4 rounded-2xl border border-white bg-white text-sm font-semibold text-[#000000] hover:opacity-90 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-50"
        >
          Apply
        </button>
      </div>
    </div>
  );
};
