"use client";

import { useEffect, useRef, type ComponentProps } from "react";

/**
 * Faixa de abas que rola de lado no celular. Abre já mostrando a aba atual e
 * esmaece a borda onde ainda há abas escondidas (regra .tab-strip no CSS).
 */
export function TabStrip({ current, className = "", ...props }: ComponentProps<"nav"> & { current: string }) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const nav = ref.current;
    if (!nav) return;
    const mark = () => {
      nav.toggleAttribute("data-more-left", nav.scrollLeft > 2);
      nav.toggleAttribute("data-more-right", nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 2);
    };
    const on = nav.querySelector<HTMLElement>('[aria-current="page"]');
    if (on) {
      const gap = on.getBoundingClientRect().left - nav.getBoundingClientRect().left;
      nav.scrollLeft += gap - (nav.clientWidth - on.offsetWidth) / 2;
    }
    mark();
    nav.addEventListener("scroll", mark, { passive: true });
    const resize = new ResizeObserver(mark);
    resize.observe(nav);
    return () => {
      nav.removeEventListener("scroll", mark);
      resize.disconnect();
    };
  }, [current]);

  return <nav ref={ref} className={`tab-strip flex overflow-x-auto overflow-y-hidden ${className}`} {...props} />;
}
