import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * A titled, sideways row of tiles. A phone swipes it; a mouse couldn't reach
 * the hidden tiles (the scrollbar is hidden and the wheel scrolls the page),
 * so it also has arrows in its header, drag-to-scroll, and a faded edge
 * where there's more.
 */
export function Rail({
  title,
  children,
  backLabel,
  nextLabel,
}: {
  title: string;
  children: ReactNode;
  backLabel: string;
  nextLabel: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [back, setBack] = useState(false);
  const [next, setNext] = useState(false);

  // Which ends have more to show. Re-checked on scroll, resize and new tiles.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      setBack(el.scrollLeft > 4);
      setNext(el.scrollLeft < el.scrollWidth - el.clientWidth - 4);
    };
    update();
    el.addEventListener('scroll', update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    const mo = new MutationObserver(update);
    mo.observe(el, { childList: true });
    return () => {
      el.removeEventListener('scroll', update);
      ro.disconnect();
      mo.disconnect();
    };
  }, []);

  // Drag with the mouse. Touch already scrolls natively.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let startX = 0;
    let startLeft = 0;
    let dragging = false;
    // On a laptop the phone frame is scaled down: screen pixels aren't the rail's pixels.
    let scale = 1;
    const onMove = (e: PointerEvent) => {
      const dx = e.clientX - startX;
      if (!dragging && Math.abs(dx) > 6) {
        dragging = true;
        el.classList.add('dragging');
      }
      if (dragging) el.scrollLeft = startLeft - dx / scale;
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      if (!dragging) return;
      dragging = false;
      el.classList.remove('dragging');
      // Browsers don't re-snap after a drag: settle on the nearest tile.
      const pad = parseFloat(getComputedStyle(el).scrollPaddingLeft) || 0;
      const left = el.getBoundingClientRect().left + pad * scale;
      const nearest = [...el.children].reduce<number | null>((best, c) => {
        const d = (c.getBoundingClientRect().left - left) / scale;
        return best === null || Math.abs(d) < Math.abs(best) ? d : best;
      }, null);
      if (nearest) el.scrollTo({ left: el.scrollLeft + nearest, behavior: 'smooth' });
      // The release ends the drag: it mustn't also open the tile under the mouse.
      const swallow = (ev: MouseEvent) => {
        ev.preventDefault();
        ev.stopPropagation();
      };
      el.addEventListener('click', swallow, { capture: true, once: true });
      setTimeout(() => el.removeEventListener('click', swallow, { capture: true }), 0);
    };
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      startX = e.clientX;
      startLeft = el.scrollLeft;
      scale = el.getBoundingClientRect().width / el.offsetWidth || 1;
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp, { once: true });
    };
    el.addEventListener('pointerdown', onDown);
    return () => {
      el.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, []);

  const page = (dir: 1 | -1) => {
    const el = ref.current;
    if (el) el.scrollBy({ left: dir * Math.max(120, el.clientWidth - 90), behavior: 'smooth' });
  };

  return (
    <>
      <div className="section-h rail-h">
        <span className="t">{title}</span>
        {(back || next) && (
          <span className="rail-nav">
            <button className="rail-arrow" onClick={() => page(-1)} disabled={!back} aria-label={backLabel}>
              <ChevronLeft size={19} strokeWidth={2.6} />
            </button>
            <button className="rail-arrow" onClick={() => page(1)} disabled={!next} aria-label={nextLabel}>
              <ChevronRight size={19} strokeWidth={2.6} />
            </button>
          </span>
        )}
      </div>
      <div className={`rail-wrap${back ? ' more-back' : ''}${next ? ' more-next' : ''}`}>
        <div className="rail" ref={ref}>
          {children}
        </div>
      </div>
    </>
  );
}
