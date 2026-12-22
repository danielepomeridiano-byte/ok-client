"use client";

import { useEffect, type RefObject } from "react";

const MOBILE_MEDIA_QUERY = "(max-width: 767px)";
const LOCK_CLASS = "mobile-chat-open";

interface UseMobileChatViewportOptions {
  enabled: boolean;
  containerRef: RefObject<HTMLElement | null>;
  scrollContainerRef?: RefObject<HTMLElement | null>;
  isNearBottomRef?: RefObject<boolean>;
}

export function useMobileChatViewport({
  enabled,
  containerRef,
  scrollContainerRef,
  isNearBottomRef,
}: UseMobileChatViewportOptions) {
  useEffect(() => {
    if (typeof window === "undefined") return;

    const root = document.documentElement;
    const body = document.body;

    const clearStyles = () => {
      root.classList.remove(LOCK_CLASS);
      body.classList.remove(LOCK_CLASS);
      const el = containerRef.current;
      if (el) {
        el.style.top = "";
        el.style.height = "";
      }
    };

    if (!enabled) {
      clearStyles();
      return;
    }

    const mql = window.matchMedia(MOBILE_MEDIA_QUERY);
    const vv = window.visualViewport;
    let lastHeight: number | null = null;
    let rafId: number | null = null;
    const timers: Array<ReturnType<typeof setTimeout>> = [];

    const clearPending = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      while (timers.length > 0) {
        const id = timers.pop();
        if (id !== undefined) clearTimeout(id);
      }
    };

    const resetDocumentScroll = () => {
      const scale = vv ? vv.scale : 1;
      if (scale > 1.01) return;
      if (window.scrollY !== 0 || window.scrollX !== 0) {
        window.scrollTo(0, 0);
      }
    };

    const syncViewport = (shouldResetOffset = false) => {
      if (!mql.matches) {
        clearStyles();
        lastHeight = null;
        return;
      }

      const el = containerRef.current;
      if (!el) return;

      root.classList.add(LOCK_CLASS);
      body.classList.add(LOCK_CLASS);

      const rawHeight = vv ? vv.height : window.innerHeight;
      const height = Math.floor(rawHeight);
      if (height <= 0) return;

      const offsetTop = Math.max(0, Math.round(vv ? vv.offsetTop : 0));
      const scale = vv ? vv.scale : 1;

      el.style.top = `${offsetTop}px`;
      el.style.height = `${height}px`;

      const heightShrank = lastHeight !== null && height < lastHeight - 40;
      lastHeight = height;

      if (heightShrank && isNearBottomRef?.current !== false) {
        const scroller = scrollContainerRef?.current;
        if (scroller) {
          scroller.scrollTop = scroller.scrollHeight;
          requestAnimationFrame(() => {
            if (scrollContainerRef?.current) {
              scrollContainerRef.current.scrollTop =
                scrollContainerRef.current.scrollHeight;
            }
          });
        }
      }

      if (shouldResetOffset && scale <= 1.01) {
        if (window.scrollY !== 0 || offsetTop > 0) {
          window.scrollTo(0, 0);
        }
      } else {
        resetDocumentScroll();
      }
    };

    const scheduleSync = (shouldResetOffset: boolean) => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        rafId = null;
        syncViewport(shouldResetOffset);
      });
    };

    const handleVisualViewportResize = () => {
      syncViewport(true);
    };

    const handleVisualViewportScroll = () => {
      syncViewport(false);
    };

    const handleWindowResize = () => {
      scheduleSync(true);
    };

    const handleWindowScroll = () => {
      if (!mql.matches) return;
      resetDocumentScroll();
      syncViewport(false);
    };

    const handleFocusChange = (ev: FocusEvent) => {
      if (!mql.matches) return;
      const container = containerRef.current;
      const target = ev.target as HTMLElement | null;
      if (!container || !target || !container.contains(target)) return;

      const isTextField =
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable;
      if (!isTextField) return;

      scheduleSync(true);
      timers.push(setTimeout(() => syncViewport(true), 120));
      timers.push(setTimeout(() => syncViewport(true), 320));
    };

    const handleMediaChange = () => {
      syncViewport(true);
    };

    // Initial lock and sync
    syncViewport(true);

    vv?.addEventListener("resize", handleVisualViewportResize);
    vv?.addEventListener("scroll", handleVisualViewportScroll);
    window.addEventListener("resize", handleWindowResize);
    window.addEventListener("scroll", handleWindowScroll, { passive: true });
    window.addEventListener("orientationchange", handleWindowResize);
    document.addEventListener("focusin", handleFocusChange);
    document.addEventListener("focusout", handleFocusChange);
    mql.addEventListener("change", handleMediaChange);

    return () => {
      clearPending();
      vv?.removeEventListener("resize", handleVisualViewportResize);
      vv?.removeEventListener("scroll", handleVisualViewportScroll);
      window.removeEventListener("resize", handleWindowResize);
      window.removeEventListener("scroll", handleWindowScroll);
      window.removeEventListener("orientationchange", handleWindowResize);
      document.removeEventListener("focusin", handleFocusChange);
      document.removeEventListener("focusout", handleFocusChange);
      mql.removeEventListener("change", handleMediaChange);
      clearStyles();
    };
  }, [enabled, containerRef, scrollContainerRef, isNearBottomRef]);
}
