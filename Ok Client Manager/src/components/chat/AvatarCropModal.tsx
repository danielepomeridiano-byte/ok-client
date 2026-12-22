"use client";

import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from "react";
import { createPortal } from "react-dom";
import { Check, RotateCcw, X, ZoomIn, ZoomOut } from "lucide-react";

const VIEW_SIZE = 256;
const OUT_SIZE = 480;

interface AvatarCropModalProps {
  file: File | null;
  saving?: boolean;
  onCancel: () => void;
  onConfirm: (croppedFile: File) => void | Promise<void>;
}

export function AvatarCropModal({
  file,
  saving = false,
  onCancel,
  onConfirm,
}: AvatarCropModalProps) {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(
    null
  );
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [processing, setProcessing] = useState(false);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragStartRef = useRef<{
    pointerX: number;
    pointerY: number;
    startX: number;
    startY: number;
  } | null>(null);

  useEffect(() => {
    if (!file) {
      setImageUrl(null);
      setNaturalSize(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setImageUrl(url);
    setNaturalSize(null);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file]);

  function clampOffset(nextX: number, nextY: number, nextZoom: number) {
    if (!naturalSize) return { x: 0, y: 0 };
    const baseScale = Math.max(
      VIEW_SIZE / naturalSize.w,
      VIEW_SIZE / naturalSize.h
    );
    const dispW = naturalSize.w * baseScale * nextZoom;
    const dispH = naturalSize.h * baseScale * nextZoom;
    const maxX = Math.max(0, (dispW - VIEW_SIZE) / 2);
    const maxY = Math.max(0, (dispH - VIEW_SIZE) / 2);
    return {
      x: Math.min(maxX, Math.max(-maxX, nextX)),
      y: Math.min(maxY, Math.max(-maxY, nextY)),
    };
  }

  function handleZoomChange(nextZoom: number) {
    const clampedZoom = Math.min(3, Math.max(1, nextZoom));
    setZoom(clampedZoom);
    setOffset((prev) => clampOffset(prev.x, prev.y, clampedZoom));
  }

  function handlePointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      startX: offset.x,
      startY: offset.y,
    };
  }

  function handlePointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (!dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.pointerX;
    const dy = e.clientY - dragStartRef.current.pointerY;
    setOffset(
      clampOffset(
        dragStartRef.current.startX + dx,
        dragStartRef.current.startY + dy,
        zoom
      )
    );
  }

  function handlePointerUp(e: ReactPointerEvent<HTMLDivElement>) {
    if (dragStartRef.current) {
      dragStartRef.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  }

  function handleWheel(e: ReactWheelEvent<HTMLDivElement>) {
    const delta = -e.deltaY * 0.0015;
    handleZoomChange(zoom + delta);
  }

  async function handleConfirm() {
    if (!imgRef.current || !naturalSize || processing || saving) return;
    setProcessing(true);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = OUT_SIZE;
      canvas.height = OUT_SIZE;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const baseScale = Math.max(
        VIEW_SIZE / naturalSize.w,
        VIEW_SIZE / naturalSize.h
      );
      const dispW = naturalSize.w * baseScale * zoom;
      const dispH = naturalSize.h * baseScale * zoom;
      const ratio = OUT_SIZE / VIEW_SIZE;

      const drawW = dispW * ratio;
      const drawH = dispH * ratio;
      const drawX = (OUT_SIZE - drawW) / 2 + offset.x * ratio;
      const drawY = (OUT_SIZE - drawH) / 2 + offset.y * ratio;

      ctx.clearRect(0, 0, OUT_SIZE, OUT_SIZE);
      ctx.save();
      ctx.beginPath();
      ctx.arc(OUT_SIZE / 2, OUT_SIZE / 2, OUT_SIZE / 2, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(imgRef.current, drawX, drawY, drawW, drawH);
      ctx.restore();

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/png")
      );
      if (!blob) return;

      const croppedFile = new File([blob], "avatar-circle.png", {
        type: "image/png",
      });
      await onConfirm(croppedFile);
    } finally {
      setProcessing(false);
    }
  }

  if (!file || !imageUrl || typeof document === "undefined") return null;

  const baseScale = naturalSize
    ? Math.max(VIEW_SIZE / naturalSize.w, VIEW_SIZE / naturalSize.h)
    : 1;
  const dispW = naturalSize ? naturalSize.w * baseScale * zoom : VIEW_SIZE;
  const dispH = naturalSize ? naturalSize.h * baseScale * zoom : VIEW_SIZE;

  return createPortal(
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/45 p-3 md:p-4"
      onClick={onCancel}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm max-h-[90dvh] overflow-y-auto md:max-h-none md:overflow-visible rounded-2xl md:rounded-3xl border border-white/60 bg-white/16 p-4 md:p-6 text-white backdrop-blur-2xl backdrop-saturate-150 backdrop-brightness-[0.86] shadow-[0_24px_60px_-15px_rgba(15,23,42,0.45),inset_0_1px_1px_rgba(255,255,255,0.8)] space-y-4 md:space-y-5"
      >
        <div className="flex items-center justify-between border-b border-white/25 pb-3">
          <div>
            <h3 className="text-base font-bold text-white">
              Regola foto profilo
            </h3>
            <p className="text-[11px] text-white/75">
              Trascina e usa lo zoom per centrare il cerchio
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full p-1 text-white/75 hover:bg-white/15 hover:text-white cursor-pointer"
            aria-label="Chiudi"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Circular Crop Area */}
        <div className="flex justify-center">
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onWheel={handleWheel}
            style={{ width: VIEW_SIZE, height: VIEW_SIZE }}
            className="relative overflow-hidden rounded-full border-2 border-white/85 bg-slate-900/40 shadow-[0_12px_32px_-8px_rgba(15,23,42,0.45),inset_0_0_0_1px_rgba(255,255,255,0.45)] touch-none cursor-grab active:cursor-grabbing select-none"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              ref={imgRef}
              src={imageUrl}
              alt="Anteprima ritaglio cerchio"
              draggable={false}
              onLoad={(e) => {
                const target = e.currentTarget;
                setNaturalSize({
                  w: target.naturalWidth || VIEW_SIZE,
                  h: target.naturalHeight || VIEW_SIZE,
                });
              }}
              style={{
                width: `${dispW}px`,
                height: `${dispH}px`,
                left: "50%",
                top: "50%",
                transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
              }}
              className="pointer-events-none absolute max-w-none select-none"
            />
          </div>
        </div>

        {/* Zoom Controls */}
        <div className="flex items-center gap-3 px-1">
          <button
            type="button"
            onClick={() => handleZoomChange(zoom - 0.15)}
            className="rounded-full border border-white/45 bg-white/14 p-1.5 text-white hover:bg-white/25 cursor-pointer"
            aria-label="Riduci zoom"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <input
            type="range"
            min={1}
            max={3}
            step={0.01}
            value={zoom}
            onChange={(e) => handleZoomChange(Number(e.target.value))}
            aria-label="Zoom foto profilo"
            className="flex-1 accent-white cursor-pointer"
          />
          <button
            type="button"
            onClick={() => handleZoomChange(zoom + 0.15)}
            className="rounded-full border border-white/45 bg-white/14 p-1.5 text-white hover:bg-white/25 cursor-pointer"
            aria-label="Aumenta zoom"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setOffset({ x: 0, y: 0 });
            }}
            title="Centra"
            aria-label="Centra immagine"
            className="rounded-full border border-white/45 bg-white/14 p-1.5 text-white hover:bg-white/25 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            disabled={processing || saving}
            onClick={onCancel}
            className="rounded-2xl border border-white/45 bg-white/12 px-4 py-2 text-xs font-medium text-white hover:bg-white/22 transition-colors cursor-pointer disabled:opacity-50"
          >
            Annulla
          </button>
          <button
            type="button"
            disabled={processing || saving || !naturalSize}
            onClick={() => void handleConfirm()}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-white/65 bg-white/24 px-5 py-2 text-xs font-semibold text-white hover:bg-white/36 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Check className="h-3.5 w-3.5" />
            <span>
              {processing || saving ? "Salvataggio..." : "Usa questa foto"}
            </span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
