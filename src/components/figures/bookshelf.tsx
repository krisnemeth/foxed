"use client";
import { useEffect, useRef, type ComponentProps } from "react";
import HL from "@/vendor/hairline/kernel";
import { bookshelf } from "./bookshelf-drawing";

/** Our own figure on Hairline's engine. It takes what the package's components take, less `intensity` and `theme`. */
export function Bookshelf({ play = false, ...rest }: ComponentProps<"div"> & { play?: boolean }) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stage = host.current;
    if (!stage) return;
    HL.inject(stage.getRootNode());
    const svg = HL.mk("svg", { viewBox: "0 0 400 320", "aria-hidden": "true" }, stage);
    const drawing = bookshelf.mount({ stage, svg, read: { textContent: "" } }, bookshelf.range[1]);
    const lap = play && !HL.reducedMotion() ? HL.tour(stage, bookshelf.tour) : null;
    return () => { lap?.stop(); drawing.destroy(); svg.remove(); };
  }, [play]);

  return <div ref={host} role="img" aria-label={bookshelf.means} {...rest} data-hairline="bookshelf" />;
}
