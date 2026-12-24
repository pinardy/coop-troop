import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";

type Ctx = CanvasRenderingContext2D;

/** How many pixels to draw for each one of the page's. Past three nobody could tell. */
export const sharpness = () => Math.min(3, window.devicePixelRatio || 1);

/**
 * A small picture on a canvas of its own. `draw` has a square to draw in that is `units` across, whatever `size` it is on
 * the page, and is asked again only when that or something in `of` changes: `of` is everything the picture goes by.
 */
export function Picture({ size, of, draw, units = 100, className = "portrait" }: { size: number; of: readonly unknown[]; draw(ctx: Ctx): void; units?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const sharp = sharpness();
    canvas.width = canvas.height = Math.round(size * sharp);
    const ctx = canvas.getContext("2d")!;
    ctx.scale((size * sharp) / units, (size * sharp) / units);
    draw(ctx);
  }, [size, ...of]);
  return <canvas ref={ref} className={className} style={{ width: size, height: size }} aria-hidden="true" />;
}

/** Keeps a canvas as sharp as its box is big: `paint` is told how big that is just now, in the page's pixels, whenever it or something in `of` changes. */
export function usePainted(ref: RefObject<HTMLCanvasElement>, of: readonly unknown[], paint: (canvas: HTMLCanvasElement, w: number, h: number) => void) {
  useLayoutEffect(() => {
    const canvas = ref.current!;
    const again = () => canvas.clientWidth && paint(canvas, canvas.clientWidth, canvas.clientHeight);
    again();
    const ro = new ResizeObserver(again);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, of);
}
