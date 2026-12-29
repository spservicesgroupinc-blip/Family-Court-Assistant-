import React, { useRef, useState, useCallback } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface MobileSwipeTrackProps {
  label: string;
  slideCount: number;
  darkSurface?: boolean;
  desktopGridClass: string;
  children: React.ReactNode;
}

const MobileSwipeTrack: React.FC<MobileSwipeTrackProps> = ({
  label,
  slideCount,
  darkSurface = false,
  desktopGridClass,
  children,
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const handleScroll = useCallback(() => {
    const el = trackRef.current;
    if (!el || slideCount <= 1) return;
    const firstChild = el.firstElementChild as HTMLElement | null;
    if (!firstChild) return;
    const step = firstChild.offsetWidth + 16; // card width + gap-4 (16px)
    if (step <= 0) return;
    const nextIdx = Math.min(slideCount - 1, Math.max(0, Math.round(el.scrollLeft / step)));
    setActiveIndex(nextIdx);
  }, [slideCount]);

  const scrollToSlide = (index: number) => {
    const el = trackRef.current;
    if (!el) return;
    const clamped = Math.min(slideCount - 1, Math.max(0, index));
    const target = el.children[clamped] as HTMLElement | undefined;
    if (target) {
      el.scrollTo({
        left: target.offsetLeft - 24,
        behavior: 'smooth',
      });
      setActiveIndex(clamped);
    }
  };

  return (
    <div>
      <div
        ref={trackRef}
        onScroll={handleScroll}
        role="region"
        aria-label={label}
        className={`flex md:grid overflow-x-auto md:overflow-visible snap-x snap-mandatory gap-4 -mx-6 px-6 md:mx-0 md:px-0 pb-2 md:pb-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${desktopGridClass}`}
      >
        {children}
      </div>

      {/* Mobile-only magnetic swipe indicators & fallback controls */}
      {slideCount > 1 && (
        <div className="md:hidden mt-4 flex items-center justify-between">
          <div className="flex items-center gap-2" role="tablist" aria-label={`${label} slides`}>
            {Array.from({ length: slideCount }).map((_, idx) => {
              const active = activeIndex === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`Go to item ${idx + 1} of ${slideCount}`}
                  onClick={() => scrollToSlide(idx)}
                  className="min-w-[28px] min-h-[44px] flex items-center justify-center cursor-pointer"
                >
                  <span
                    className={`block h-1.5 rounded-full transition-all duration-200 ${
                      active
                        ? darkSurface
                          ? 'w-6 bg-brass-300'
                          : 'w-6 bg-legal-900'
                        : darkSurface
                        ? 'w-2 bg-legal-700'
                        : 'w-2 bg-slate-300'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => scrollToSlide(activeIndex - 1)}
              disabled={activeIndex === 0}
              aria-label={`Previous ${label}`}
              className={`min-w-[44px] min-h-[44px] flex items-center justify-center rounded-md border transition-colors disabled:opacity-35 cursor-pointer ${
                darkSurface
                  ? 'border-legal-700 text-legal-200 active:bg-legal-800'
                  : 'border-slate-300 text-legal-800 active:bg-slate-100'
              }`}
            >
              <ChevronLeft className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => scrollToSlide(activeIndex + 1)}
              disabled={activeIndex === slideCount - 1}
              aria-label={`Next ${label}`}
              className={`min-w-[44px] min-h-[44px] flex items-center justify-center rounded-md border transition-colors disabled:opacity-35 cursor-pointer ${
                darkSurface
                  ? 'border-legal-700 text-legal-200 active:bg-legal-800'
                  : 'border-slate-300 text-legal-800 active:bg-slate-100'
              }`}
            >
              <ChevronRight className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default MobileSwipeTrack;
