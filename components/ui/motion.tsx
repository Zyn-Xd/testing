"use client";

import { type ComponentProps, type ElementType, type PointerEvent, useEffect, useRef } from "react";

export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const scrollStyle = (): ScrollBehavior => (calm() ? "auto" : "smooth");
const ease = "cubic-bezier(.2,.75,.2,1)";

export function animate(element: Element | null, frames: Keyframe[], options: KeyframeAnimationOptions = {}) {
  if (element && !calm()) element.animate(frames, { duration: 800, easing: ease, fill: "backwards", ...options });
}

const wipes = ["inset(100% 0 0 0)", "inset(0 100% 0 0)", "inset(0 0 100% 0)", "inset(0 0 0 100%)"];
const entrances = {
  rise: (el: Element, i: number) => animate(el, [{ translate: "0 46px", opacity: 0 }, { translate: "0 0", opacity: 1 }], { delay: (i % 4) * 60 }),
  side: (el: Element, i: number) => animate(el, [{ translate: "-60px 0", opacity: 0 }, { translate: "0 0", opacity: 1 }], { delay: i * 90 }),
  pop: (el: Element, i: number) => animate(el, [{ scale: 0, rotate: "-40deg" }, { scale: 1.2, rotate: "8deg", offset: 0.65 }, { scale: 1, rotate: "0deg" }], { delay: 150 + i * 110, duration: 700 }),
  wipe: (el: Element, i: number) => {
    animate(el, [{ clipPath: wipes[i % 4] }, { clipPath: "inset(0 0 0 0)" }], { duration: 1000, delay: (i % 4) * 90 });
    animate(el.querySelector("img"), [{ scale: 1.3 }, { scale: 1 }], { duration: 1400, delay: (i % 4) * 90 });
  },
};
export type Entrance = keyof typeof entrances;

/** Plays an entrance once, the first time the element comes into view. */
export function useEntrance<T extends Element>(kind: Entrance, order = 0) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        seen.disconnect();
        entrances[kind](element, order);
      },
      { rootMargin: "0px 0px -6% 0px" },
    );
    seen.observe(element);
    return () => seen.disconnect();
  }, [kind, order]);
  return ref;
}

export function Enter<Tag extends ElementType = "div">({ as, kind = "rise", order, ...rest }: { as?: Tag; kind?: Entrance; order?: number } & Omit<ComponentProps<Tag>, "as" | "ref">) {
  const ref = useEntrance<Element>(kind, order);
  const Element: ElementType = as ?? "div";
  return <Element ref={ref} {...rest} />;
}

const finePointer = () => matchMedia("(hover: hover) and (pointer: fine)").matches && !calm();

/** The photo tilts slightly toward the mouse. */
export const tilt = {
  onPointerMove(event: PointerEvent<HTMLElement>) {
    if (!finePointer()) return;
    const box = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - box.x) / box.width - 0.5) * 7;
    const y = (0.5 - (event.clientY - box.y) / box.height) * 7;
    event.currentTarget.style.transform = `perspective(900px) rotateY(${x}deg) rotateX(${y}deg)`;
  },
  onPointerLeave(event: PointerEvent<HTMLElement>) {
    event.currentTarget.style.transform = "";
  },
};

/** The button leans toward the mouse. */
export const magnet = {
  onPointerMove(event: PointerEvent<HTMLElement>) {
    if (!finePointer()) return;
    const box = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.translate = `${(event.clientX - box.x - box.width / 2) * 0.18}px ${(event.clientY - box.y - box.height / 2) * 0.28}px`;
  },
  onPointerLeave(event: PointerEvent<HTMLElement>) {
    event.currentTarget.style.translate = "";
  },
};
