import React, { useState, useRef, useEffect, useCallback } from 'react';
import { X, Download, ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';

interface MediaViewerModalProps {
  mediaUrl: string | null;
  mediaType: 'image' | 'video' | null;
  onClose: () => void;
}

export const MediaViewerModal: React.FC<MediaViewerModalProps> = ({ mediaUrl, mediaType, onClose }) => {
  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  // Touch tracking refs for pinch-to-zoom & pan
  const dragStartRef = useRef({ x: 0, y: 0, startX: 0, startY: 0 });
  const initialPinchDistanceRef = useRef<number | null>(null);
  const initialScaleRef = useRef(1);
  const lastTapRef = useRef<number>(0);

  // Reset adjustments whenever media changes
  useEffect(() => {
    setScale(1);
    setPosition({ x: 0, y: 0 });
  }, [mediaUrl]);

  const handleResetZoom = () => {
    setScale(1);
    setPosition({ x: 0, y: 0 });
  };

  const handleZoomIn = () => {
    setScale((prev) => Math.min(prev + 0.5, 4));
  };

  const handleZoomOut = () => {
    setScale((prev) => {
      const next = Math.max(prev - 0.5, 1);
      if (next === 1) setPosition({ x: 0, y: 0 });
      return next;
    });
  };

  // Double tap to zoom toggle
  const handleDoubleTap = (e: React.MouseEvent | React.TouchEvent) => {
    e.stopPropagation();
    const now = Date.now();
    if (now - lastTapRef.current < 300) {
      if (scale > 1) {
        handleResetZoom();
      } else {
        setScale(2.5);
      }
      lastTapRef.current = 0;
    } else {
      lastTapRef.current = now;
    }
  };

  // Mouse drag pan
  const handleMouseDown = (e: React.MouseEvent) => {
    if (scale <= 1) return;
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      startX: position.x,
      startY: position.y
    };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || scale <= 1) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setPosition({
      x: dragStartRef.current.startX + dx,
      y: dragStartRef.current.startY + dy
    });
  };

  const handleMouseUp = () => setIsDragging(false);

  // 2-Finger Pinch Zoom & Pan Touch Handlers
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      // 2 fingers: pinch zoom initialization
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      initialPinchDistanceRef.current = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      initialScaleRef.current = scale;
      setIsDragging(false);
    } else if (e.touches.length === 1 && scale > 1) {
      // 1 finger: pan when zoomed in
      const t = e.touches[0];
      setIsDragging(true);
      dragStartRef.current = {
        x: t.clientX,
        y: t.clientY,
        startX: position.x,
        startY: position.y
      };
      handleDoubleTap(e);
    } else if (e.touches.length === 1) {
      handleDoubleTap(e);
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && initialPinchDistanceRef.current !== null) {
      // Pinch to zoom calculation
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const currentDist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      const ratio = currentDist / initialPinchDistanceRef.current;
      const newScale = Math.min(Math.max(initialScaleRef.current * ratio, 1), 4.5);
      setScale(newScale);
      if (newScale === 1) {
        setPosition({ x: 0, y: 0 });
      }
    } else if (e.touches.length === 1 && isDragging && scale > 1) {
      // 1 finger pan
      const t = e.touches[0];
      const dx = t.clientX - dragStartRef.current.x;
      const dy = t.clientY - dragStartRef.current.y;
      setPosition({
        x: dragStartRef.current.startX + dx,
        y: dragStartRef.current.startY + dy
      });
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (e.touches.length < 2) {
      initialPinchDistanceRef.current = null;
    }
    if (e.touches.length === 0) {
      setIsDragging(false);
    }
  };

  if (!mediaUrl || !mediaType) return null;

  return (
    <div
      className="fixed inset-0 bg-black/95 z-50 flex items-center justify-center p-2 sm:p-4 backdrop-blur-md animate-in fade-in select-none touch-none"
      onClick={handleResetZoom}
    >
      {/* Top action bar */}
      <div
        className="absolute top-4 right-4 flex items-center space-x-2 z-20"
        onClick={(e) => e.stopPropagation()}
      >
        <a
          href={mediaUrl}
          download="chatflayer-media"
          className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition active:scale-95 shadow-lg"
          title="Download Media"
          aria-label="Download media"
        >
          <Download className="w-5 h-5" />
        </a>
        <button
          onClick={onClose}
          className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition active:scale-95 shadow-lg"
          title="Close Media Viewer"
          aria-label="Close viewer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Floating Zoom Controls Bar */}
      <div
        className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 flex items-center space-x-2 px-3 py-1.5 rounded-full bg-zinc-900/90 border border-white/15 text-white shadow-2xl backdrop-blur-md"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={handleZoomOut}
          disabled={scale <= 1}
          className="p-1.5 rounded-full hover:bg-white/10 disabled:opacity-40 transition"
          title="Zoom Out"
        >
          <ZoomOut className="w-4 h-4" />
        </button>

        <span className="text-xs font-mono font-bold px-1.5 min-w-[42px] text-center text-zinc-300">
          {Math.round(scale * 100)}%
        </span>

        <button
          type="button"
          onClick={handleZoomIn}
          disabled={scale >= 4}
          className="p-1.5 rounded-full hover:bg-white/10 disabled:opacity-40 transition"
          title="Zoom In"
        >
          <ZoomIn className="w-4 h-4" />
        </button>

        {scale > 1 && (
          <button
            type="button"
            onClick={handleResetZoom}
            className="p-1.5 rounded-full hover:bg-white/10 transition text-emerald-400"
            title="Reset Zoom"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Zoomable Content Stage */}
      <div
        data-allow-zoom="true"
        className="allow-zoom media-viewer-content max-w-5xl max-h-[85vh] w-full flex items-center justify-center overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        style={{ cursor: scale > 1 ? (isDragging ? 'grabbing' : 'grab') : 'default' }}
      >
        {mediaType === 'image' ? (
          <img
            src={mediaUrl}
            alt="Fullscreen media"
            draggable={false}
            className="max-h-[85vh] max-w-full rounded-2xl object-contain shadow-2xl pointer-events-none transition-transform duration-75 ease-out"
            style={{
              transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`
            }}
          />
        ) : (
          <div
            className="max-h-[85vh] max-w-full rounded-2xl shadow-2xl overflow-hidden bg-black transition-transform duration-75 ease-out"
            style={{
              transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`
            }}
          >
            <video
              src={mediaUrl}
              controls
              autoPlay
              playsInline
              className="max-h-[85vh] max-w-full"
            />
          </div>
        )}
      </div>
    </div>
  );
};
