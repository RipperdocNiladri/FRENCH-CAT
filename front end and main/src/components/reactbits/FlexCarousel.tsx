'use client';

import React, { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import featureNeuralGuard from '../../assets/images/feature_neural_guard_1797391577273.jpg';
import featureOutputVault from '../../assets/images/feature_output_vault_1797391576322.jpg';
import featurePolicyEngine from '../../assets/images/feature_policy_engine_1797391574489.jpg';
import featurePromptShield from '../../assets/images/feature_prompt_shield_1797391576217.jpg';

type BendPreset = 'liquid' | 'ribbon' | 'vortex' | 'arch';
type CurlMode = 'twist' | 'rise' | 'fall';
type CarouselIntro = 'rise' | 'bloom' | 'spin' | 'deal' | 'none';
type CardFit = 'natural' | 'portrait' | 'square' | 'landscape';

export interface FlexCarouselItem {
  src: string;
  alt?: string;
  title?: string;
  subtitle?: string;
}

interface PresetValues {
  lensWidth: number;
  lensHeight: number;
  tilt: number;
  roundness: number;
  bend: number;
  reach: number;
  curl: CurlMode;
  dispersion: number;
  liquid: number;
  followCursor: boolean;
}

export interface FlexCarouselProps extends Partial<PresetValues> {
  items?: FlexCarouselItem[];
  activeIndex?: number;
  preset?: BendPreset;
  intro?: CarouselIntro;
  cardHeight?: number;
  gap?: number;
  radius?: number;
  fit?: CardFit;
  squeeze?: number;
  focusOnClick?: boolean;
  autoplay?: boolean;
  interval?: number;
  captions?: boolean;
  captureWheel?: boolean;
  onChange?: (index: number, item: FlexCarouselItem) => void;
  onSelect?: (index: number, item: FlexCarouselItem) => void;
  className?: string;
  style?: CSSProperties;
}

const DEFAULT_ITEMS: FlexCarouselItem[] = [
  {
    src: featurePromptShield,
    alt: 'Luminous glassmorphic prompt shield prism filtering incoming data streams',
    title: 'Prompt Shield',
    subtitle: 'Sub-65ms 6-layer prompt inspection'
  },
  {
    src: featureNeuralGuard,
    alt: 'Iridescent crystalline neural lattice protecting autonomous agent tools',
    title: 'Neural Tool Guard',
    subtitle: 'Agent function & boundary authorization'
  },
  {
    src: featureOutputVault,
    alt: 'Frosted quartz vault chamber locking secrets and PII from leaking',
    title: 'Output Vault',
    subtitle: 'Post-inference PII & token redaction'
  },
  {
    src: featurePolicyEngine,
    alt: 'Suspended prism sliders representing adaptive security policy calibration',
    title: 'Policy Engine',
    subtitle: 'Per-project allow, review & block rules'
  }
];

const STYLE = `
@keyframes flex-carousel-title { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
`;

const FlexCarousel = ({
  items = DEFAULT_ITEMS,
  activeIndex: controlledIndex,
  preset = 'liquid',
  gap = 18,
  radius = 20,
  focusOnClick = true,
  autoplay = false,
  interval = 4.5,
  captions = true,
  followCursor = true,
  onChange,
  onSelect,
  className = '',
  style
}: FlexCarouselProps) => {
  const list = items && items.length ? items : DEFAULT_ITEMS;
  const containerRef = useRef<HTMLDivElement>(null);
  const [internalActive, setInternalActive] = useState(0);
  const [zoomedIdx, setZoomedIdx] = useState<number | null>(null);
  const [hovered, setHovered] = useState(false);
  const [pointerTilt, setPointerTilt] = useState({ x: 0, y: 0 });
  const dragStartRef = useRef<{ x: number; dragging: boolean } | null>(null);

  const active =
    typeof controlledIndex === 'number' && controlledIndex >= 0 && controlledIndex < list.length
      ? controlledIndex
      : internalActive;

  const commitIndex = useCallback(
    (nextIdx: number) => {
      const normalized = ((nextIdx % list.length) + list.length) % list.length;
      setInternalActive(normalized);
      onChange?.(normalized, list[normalized]);
    },
    [list, onChange]
  );

  useEffect(() => {
    if (!autoplay || hovered || zoomedIdx !== null || list.length <= 1) return undefined;
    const timer = window.setInterval(() => {
      commitIndex(active + 1);
    }, Math.max(2000, interval * 1000));
    return () => window.clearInterval(timer);
  }, [autoplay, hovered, zoomedIdx, interval, active, list.length, commitIndex]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!followCursor || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(rect.width, 1) - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / Math.max(rect.height, 1) - 0.5) * 2;
    setPointerTilt({ x: nx, y: ny });

    if (dragStartRef.current && Math.abs(e.clientX - dragStartRef.current.x) > 12) {
      dragStartRef.current.dragging = true;
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragStartRef.current = { x: e.clientX, dragging: false };
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    if (dragStartRef.current.dragging && Math.abs(dx) > 36) {
      commitIndex(dx < 0 ? active + 1 : active - 1);
    }
    dragStartRef.current = null;
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      commitIndex(active + 1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      commitIndex(active - 1);
    } else if (e.key === 'Escape' && zoomedIdx !== null) {
      e.preventDefault();
      setZoomedIdx(null);
    }
  };

  const current = list[active] || list[0];
  const label = current ? current.title || current.alt || `Image ${active + 1}` : '';

  return (
    <div
      ref={containerRef}
      role="region"
      aria-roledescription="carousel"
      aria-label="Image carousel"
      tabIndex={0}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => {
        setHovered(false);
        setPointerTilt({ x: 0, y: 0 });
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onKeyDown={handleKeyDown}
      className={`relative h-full w-full select-none overflow-hidden outline-none flex flex-col items-center justify-center px-4 sm:px-8 py-6 focus-visible:ring-2 focus-visible:ring-blue-500/60 ${className}`.trim()}
      style={style}
    >
      <style>{STYLE}</style>

      {/* Subtle refractive background glow synced with active card */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-60 transition-all duration-700"
        style={{
          background: `radial-gradient(circle at ${50 + pointerTilt.x * 14}% ${
            45 + pointerTilt.y * 12
          }%, rgba(129,140,248,0.22), rgba(45,212,191,0.12) 38%, transparent 70%)`
        }}
      />

      {/* 3D Perspective Refractive Card Stage */}
      <div
        className="relative w-full max-w-5xl h-[240px] sm:h-[290px] flex items-center justify-center"
        style={{ perspective: '1200px' }}
      >
        {list.map((item, idx) => {
          let offset = idx - active;
          if (offset > list.length / 2) offset -= list.length;
          if (offset < -list.length / 2) offset += list.length;
          const abs = Math.abs(offset);
          const isCenter = offset === 0;
          const isZoomed = zoomedIdx === idx;

          const translateX = offset * (238 + gap * 2);
          const translateZ = isZoomed ? 120 : -abs * 110;
          const rotateY =
            preset === 'arch'
              ? offset * -14
              : offset * -20 + (isCenter ? pointerTilt.x * 5 : 0);
          const rotateX = isCenter ? -pointerTilt.y * 4 : 0;
          const scale = isZoomed ? 1.12 : isCenter ? 1 : Math.max(0.74, 1 - abs * 0.14);
          const opacity = abs > 2 ? 0 : Math.max(0.35, 1 - abs * 0.3);

          return (
            <button
              key={`${item.src}-${idx}`}
              type="button"
              aria-label={`Inspect ${item.title || item.alt || `feature ${idx + 1}`}`}
              onClick={() => {
                if (dragStartRef.current?.dragging) return;
                if (isCenter) {
                  onSelect?.(idx, item);
                  if (focusOnClick) setZoomedIdx(isZoomed ? null : idx);
                } else {
                  setZoomedIdx(null);
                  commitIndex(idx);
                }
              }}
              style={{
                borderRadius: `${radius}px`,
                transform: `translate3d(${translateX}px, 0px, ${translateZ}px) rotateY(${rotateY}deg) rotateX(${rotateX}deg) scale(${scale})`,
                opacity,
                zIndex: isZoomed ? 40 : 20 - abs,
                transition:
                  'transform 560ms cubic-bezier(0.22, 1, 0.36, 1), opacity 420ms ease, box-shadow 360ms ease'
              }}
              className={`group absolute w-[240px] sm:w-[330px] h-[184px] sm:h-[240px] overflow-hidden cursor-pointer border text-left ${
                isCenter
                  ? 'border-indigo-400/75 shadow-[0_24px_60px_-18px_rgba(37,99,235,0.42)] dark:shadow-[0_24px_64px_-18px_rgba(129,140,248,0.42)]'
                  : 'border-white/30 dark:border-white/15 shadow-xl'
              }`}
            >
              <img
                src={item.src}
                alt={item.alt || item.title || ''}
                draggable={false}
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
              />
              {/* Liquid glass specular glaze */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-slate-950/75 via-slate-950/15 to-white/20"
              />
              <div className="absolute inset-x-0 bottom-0 p-3.5 sm:p-4 text-white">
                <p className="font-display text-sm font-bold tracking-tight drop-shadow-sm">
                  {item.title}
                </p>
                {item.subtitle && (
                  <p className="mt-0.5 text-[11px] text-slate-200/90 line-clamp-1">
                    {item.subtitle}
                  </p>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {captions && current && (
        <div
          key={active}
          className="relative z-20 mt-4 flex items-center gap-2 text-xs font-mono text-slate-600 dark:text-slate-300 animate-[flex-carousel-title_380ms_cubic-bezier(0.22,1,0.36,1)]"
        >
          <span className="font-semibold text-blue-600 dark:text-indigo-300">
            {String(active + 1).padStart(2, '0')}
          </span>
          <span className="opacity-45">/</span>
          <span className="opacity-70">{String(list.length).padStart(2, '0')}</span>
          <span className="opacity-45">·</span>
          <span className="font-sans font-medium text-slate-800 dark:text-slate-100">
            {current.title}
          </span>
        </div>
      )}

      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {`${label}, ${active + 1} of ${list.length}`}
      </div>
    </div>
  );
};

export default FlexCarousel;
