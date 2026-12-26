import { useRef, useState, useCallback } from 'react';
import type React from 'react';

interface DragScrollOptions {
  /** Minimum pointer travel in px before treating the gesture as a drag instead of a click. */
  dragThreshold?: number;
}

/**
 * Enables smooth mouse click-and-drag scrolling alongside native touch scrolling
 * for horizontal overflow containers. Distinguishes short clicks from drags so
 * nested links/buttons remain clickable.
 */
export function useDragScroll<T extends HTMLElement = HTMLDivElement>(options: DragScrollOptions = {}) {
  const { dragThreshold = 6 } = options;
  const ref = useRef<T | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isInteracting, setIsInteracting] = useState(false);

  const stateRef = useRef({
    active: false,
    startX: 0,
    startScrollLeft: 0,
    moved: false,
  });

  const onPointerDown = useCallback((e: React.PointerEvent<T>) => {
    // Only apply JS dragging for mouse pointers; touch uses native smooth momentum scrolling.
    if (e.pointerType !== 'mouse' || e.button !== 0) {
      setIsInteracting(true);
      return;
    }
    const el = ref.current;
    if (!el) return;

    stateRef.current = {
      active: true,
      startX: e.clientX,
      startScrollLeft: el.scrollLeft,
      moved: false,
    };
    setIsInteracting(true);
  }, []);

  const onPointerMove = useCallback(
    (e: React.PointerEvent<T>) => {
      const s = stateRef.current;
      if (!s.active || e.pointerType !== 'mouse') return;
      const el = ref.current;
      if (!el) return;

      const dx = e.clientX - s.startX;
      if (!s.moved && Math.abs(dx) >= dragThreshold) {
        s.moved = true;
        setIsDragging(true);
      }
      if (s.moved) {
        e.preventDefault();
        el.scrollLeft = s.startScrollLeft - dx;
      }
    },
    [dragThreshold]
  );

  const endDrag = useCallback(() => {
    if (stateRef.current.active) {
      stateRef.current.active = false;
    }
    setIsDragging(false);
    setIsInteracting(false);
  }, []);

  const onClickCapture = useCallback((e: React.MouseEvent<T>) => {
    if (stateRef.current.moved) {
      e.preventDefault();
      e.stopPropagation();
      stateRef.current.moved = false;
    }
  }, []);

  const onMouseEnter = useCallback(() => setIsInteracting(true), []);
  const onMouseLeave = useCallback(() => {
    if (stateRef.current.active) {
      stateRef.current.active = false;
      setIsDragging(false);
    }
    setIsInteracting(false);
  }, []);

  const onTouchStart = useCallback(() => setIsInteracting(true), []);
  const onTouchEnd = useCallback(() => setIsInteracting(false), []);

  const scrollByAmount = useCallback((delta: number) => {
    ref.current?.scrollBy({ left: delta, behavior: 'smooth' });
  }, []);

  return {
    ref,
    isDragging,
    isInteracting,
    scrollByAmount,
    dragHandlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: endDrag,
      onPointerCancel: endDrag,
      onClickCapture,
      onMouseEnter,
      onMouseLeave,
      onTouchStart,
      onTouchEnd,
    },
  };
}
