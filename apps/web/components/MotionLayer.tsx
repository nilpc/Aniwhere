"use client";
import { animate } from "framer-motion";
import { lazy, Suspense, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { PromoProps } from "../promos/SpotlightPromo";

const PromoPlayer = lazy(() => import("./PromoPlayer"));
type Spotlight = PromoProps & { host: HTMLElement };
export default function MotionLayer() {
  const [promo, setPromo] = useState<Spotlight | null>(null);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const root = document.getElementById("ani")!;
    const animating = new Map<
      HTMLElement,
      { stop: () => void; finished: Promise<unknown> }
    >();
    const bind = new AbortController();
    const { signal } = bind;
    const update = () => {
      root.classList.toggle("motion-ready", !media.matches);
      if (media.matches) {
        for (const [el, animation] of animating) {
          animation.stop();
          el.style.removeProperty("transform");
          el.style.removeProperty("opacity");
        }
        animating.clear();
        setPromo(null);
      }
    };
    update();
    media.addEventListener("change", update, { signal });
    const track = (
      el: HTMLElement,
      animation: { stop: () => void; finished: Promise<unknown> },
    ) => {
      animating.set(el, animation);
      animation.finished.then(() => {
        if (animating.get(el) === animation) animating.delete(el);
      });
    };
    const enter = (event: Event) => {
      if (media.matches) return;
      const el = (event as CustomEvent<HTMLElement>).detail;
      if (!el) return;
      track(
        el,
        animate(
          el,
          { opacity: [0.35, 1], y: [9, 0] },
          { duration: 0.25, ease: "easeOut" },
        ),
      );
    };
    const expand = (event: Event) => {
      if (media.matches || !(event.target instanceof Element)) return;
      const target = event.target.closest<HTMLElement>(".card");
      if (!target) return;
      const over = event as MouseEvent;
      if (
        over.relatedTarget instanceof Node &&
        target.contains(over.relatedTarget)
      )
        return;
      if (
        event.type.startsWith("pointer") &&
        (event as PointerEvent).pointerType === "touch"
      )
        return;
      const open = event.type === "pointerover" || event.type === "focusin";
      if (
        !open &&
        (event.type === "focusout"
          ? target.matches(":hover")
          : target.matches(":focus-within"))
      )
        return;
      animating.get(target)?.stop();
      track(
        target,
        animate(
          target,
          { scale: open ? 1.035 : 1, y: open ? -3 : 0 },
          { duration: 0.18, ease: "easeOut" },
        ),
      );
    };
    for (const key of ["focusin", "focusout", "pointerover", "pointerout"])
      root.addEventListener(key, expand, { signal });
    window.addEventListener("ani:page", enter, { signal });
    window.addEventListener(
      "ani:promo",
      (event) => {
        const next = (event as CustomEvent<Spotlight | null>).detail;
        setPromo(media.matches ? null : next);
      },
      { signal },
    );
    return () => {
      bind.abort();
      root.classList.remove("motion-ready");
      for (const item of animating.values()) item.stop();
    };
  }, []);
  return promo
    ? createPortal(
        <Suspense fallback={null}>
          <PromoPlayer
            key={promo.id}
            id={promo.id}
            name={promo.name}
            accent={promo.accent}
          />
        </Suspense>,
        promo.host,
      )
    : null;
}
