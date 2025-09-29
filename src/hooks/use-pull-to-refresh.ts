"use client";

import { useRef, useCallback, useEffect } from "react";

interface PullToRefreshOptions {
  threshold?: number;
  onRefresh: () => Promise<void> | void;
  enabled?: boolean;
}

export function usePullToRefresh({
  threshold = 80,
  onRefresh,
  enabled = true,
}: PullToRefreshOptions) {
  const startY = useRef(0);
  const currentY = useRef(0);
  const isDragging = useRef(false);
  const isRefreshing = useRef(false);
  const elementRef = useRef<HTMLDivElement>(null);

  const handleTouchStart = useCallback((e: TouchEvent) => {
    if (!enabled || isRefreshing.current) return;
    
    const element = elementRef.current;
    if (!element || element.scrollTop > 0) return;

    startY.current = e.touches[0].clientY;
    isDragging.current = true;
  }, [enabled]);

  const handleTouchMove = useCallback((e: TouchEvent) => {
    if (!enabled || !isDragging.current || isRefreshing.current) return;

    const element = elementRef.current;
    if (!element || element.scrollTop > 0) {
      isDragging.current = false;
      return;
    }

    currentY.current = e.touches[0].clientY;
    const deltaY = currentY.current - startY.current;

    if (deltaY > 0) {
      e.preventDefault();
      const pullDistance = Math.min(deltaY * 0.5, threshold * 1.5);
      
      // Apply visual feedback
      element.style.transform = `translateY(${pullDistance}px)`;
      element.style.transition = "none";
      
      // Add pull indicator class when threshold is reached
      if (pullDistance >= threshold) {
        element.classList.add("pull-threshold-reached");
      } else {
        element.classList.remove("pull-threshold-reached");
      }
    }
  }, [enabled, threshold]);

  const handleTouchEnd = useCallback(async () => {
    if (!enabled || !isDragging.current || isRefreshing.current) return;

    const element = elementRef.current;
    if (!element) return;

    const deltaY = currentY.current - startY.current;
    const pullDistance = Math.min(deltaY * 0.5, threshold * 1.5);

    isDragging.current = false;

    if (pullDistance >= threshold) {
      isRefreshing.current = true;
      element.classList.add("refreshing");
      
      try {
        await onRefresh();
      } catch (error) {
        console.error("Pull to refresh error:", error);
      } finally {
        isRefreshing.current = false;
        element.classList.remove("refreshing", "pull-threshold-reached");
      }
    }

    // Reset transform with transition
    element.style.transition = "transform 0.3s ease-out";
    element.style.transform = "translateY(0)";
    
    // Clean up transition after animation
    setTimeout(() => {
      if (element) {
        element.style.transition = "";
      }
    }, 300);
  }, [enabled, threshold, onRefresh]);

  useEffect(() => {
    const element = elementRef.current;
    if (!element || !enabled) return;

    element.addEventListener("touchstart", handleTouchStart, { passive: false });
    element.addEventListener("touchmove", handleTouchMove, { passive: false });
    element.addEventListener("touchend", handleTouchEnd, { passive: true });

    return () => {
      element.removeEventListener("touchstart", handleTouchStart);
      element.removeEventListener("touchmove", handleTouchMove);
      element.removeEventListener("touchend", handleTouchEnd);
    };
  }, [handleTouchStart, handleTouchMove, handleTouchEnd, enabled]);

  return {
    elementRef,
    isRefreshing: isRefreshing.current,
  };
}
