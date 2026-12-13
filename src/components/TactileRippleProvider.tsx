"use client";

import { useEffect } from "react";

/**
 * Attaches realistic water-drop ripple feedback to any button or
 * `.tactile-surface` card across Customer and Admin screens.
 */
export function TactileRippleProvider() {
  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      if (event.button !== 0 && event.pointerType === "mouse") return;
      const target = event.target as HTMLElement | null;
      if (!target) return;

      const surface = target.closest(
        ".tactile-surface, button:not(:disabled)"
      ) as HTMLElement | null;
      if (!surface) return;
      if ((surface as HTMLButtonElement).disabled) return;
      if (surface.dataset.noRipple === "true") return;

      const rect = surface.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      // Ensure clipping and positioning so the water drop stays neatly inside
      const computed = window.getComputedStyle(surface);
      if (computed.position === "static") {
        surface.style.position = "relative";
      }
      if (computed.overflow !== "hidden") {
        surface.style.overflow = "hidden";
      }

      const size = Math.max(rect.width, rect.height) * 2.1;
      const x = event.clientX ? event.clientX - rect.left : rect.width / 2;
      const y = event.clientY ? event.clientY - rect.top : rect.height / 2;

      const ripple = document.createElement("span");
      const isLightSurface =
        surface.dataset.rippleTone === "dark" ||
        surface.classList.contains("glass-card") ||
        surface.classList.contains("glass-card-strong") ||
        surface.classList.contains("bg-white");

      ripple.className = isLightSurface
        ? "water-drop-ripple water-drop-ripple-dark"
        : "water-drop-ripple";
      ripple.style.width = `${size}px`;
      ripple.style.height = `${size}px`;
      ripple.style.left = `${x}px`;
      ripple.style.top = `${y}px`;

      surface.appendChild(ripple);

      const cleanup = () => {
        if (ripple.parentNode) {
          ripple.parentNode.removeChild(ripple);
        }
      };

      ripple.addEventListener("animationend", cleanup, { once: true });
      window.setTimeout(cleanup, 700);
    };

    document.addEventListener("pointerdown", handlePointerDown, {
      passive: true,
    });
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, []);

  return null;
}
