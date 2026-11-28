"use client";

import { useState, useRef, useEffect, ReactNode } from "react";
import Link from "next/link";

interface DraggableFolderProps {
  children: ReactNode;
  href: string;
  label?: string;
  initialX: number;
  initialY: number;
  target?: string;
  rel?: string;
}

export function DraggableFolder({
  children,
  href,
  label,
  initialX,
  initialY,
  target,
  rel,
}: DraggableFolderProps) {
  const [position, setPosition] = useState({ x: initialX, y: initialY });
  const [isDragging, setIsDragging] = useState(false);
  const [hasDragged, setHasDragged] = useState(false);
  const dragStartPos = useRef({ x: 0, y: 0 });
  const currentPositionRef = useRef({ x: initialX, y: initialY });
  // Where the user last put the icon (before clamping to the current window size)
  const savedPositionRef = useRef({ x: initialX, y: initialY });
  const isDraggingRef = useRef(false);
  const positionAtDragStart = useRef({ x: initialX, y: initialY });
  const elementRef = useRef<HTMLDivElement>(null);

  // Keep the whole element inside its container (position is the element's center)
  const clampPosition = (pos: { x: number; y: number }) => {
    const element = elementRef.current;
    const container = element?.offsetParent as HTMLElement | null;
    if (!element || !container) return pos;

    const halfWidthPercent = (element.offsetWidth / 2 / container.clientWidth) * 100;
    const halfHeightPercent = (element.offsetHeight / 2 / container.clientHeight) * 100;
    // If the container is momentarily too small to fit the element (e.g. a phone
    // reporting a zero-size viewport while switching apps), leave the position alone
    const clamp = (value: number, min: number, max: number) =>
      min > max ? value : Math.min(Math.max(value, min), max);

    return {
      x: clamp(pos.x, halfWidthPercent, 100 - halfWidthPercent),
      y: clamp(pos.y, halfHeightPercent, 100 - halfHeightPercent),
    };
  };

  // Load position from localStorage on mount
  useEffect(() => {
    const saved =
      localStorage.getItem(`folder-position-${href}`) ||
      (href === "/work" ? localStorage.getItem("folder-position-/projects") : null);

    const frame = window.requestAnimationFrame(() => {
      try {
        const parsed = saved
          ? (JSON.parse(saved) as { x?: unknown; y?: unknown })
          : { x: initialX, y: initialY };
        if (typeof parsed.x !== "number" || typeof parsed.y !== "number") return;
        savedPositionRef.current = { x: parsed.x, y: parsed.y };
        // Clamp so saved (or initial) positions outside the window are pulled back into view
        const restoredPosition = clampPosition(savedPositionRef.current);
        setPosition(restoredPosition);
        currentPositionRef.current = restoredPosition;
        positionAtDragStart.current = restoredPosition;
      } catch {
        localStorage.removeItem(`folder-position-${href}`);
      }
    });

    return () => window.cancelAnimationFrame(frame);
  }, [href, initialX, initialY]);

  // Re-clamp the saved position when the window resizes so icons can't end up
  // off-screen. Only drags save, so a temporary size never overwrites the layout.
  useEffect(() => {
    const handleResize = () => {
      if (isDraggingRef.current) return;
      const clamped = clampPosition(savedPositionRef.current);
      currentPositionRef.current = clamped;
      setPosition(clamped);
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    if (!isDragging) return;

    const updatePosition = (clientX: number, clientY: number) => {
      const deltaX = clientX - dragStartPos.current.x;
      const deltaY = clientY - dragStartPos.current.y;

      if (Math.abs(deltaX) > 3 || Math.abs(deltaY) > 3) {
        setHasDragged(true);
      }

      // Convert pixel delta to percentage delta of the container
      const container = elementRef.current?.offsetParent as HTMLElement | null;
      const width = container?.clientWidth || window.innerWidth;
      const height = container?.clientHeight || window.innerHeight;
      const deltaXPercent = (deltaX / width) * 100;
      const deltaYPercent = (deltaY / height) * 100;

      const nextPosition = clampPosition({
        x: positionAtDragStart.current.x + deltaXPercent,
        y: positionAtDragStart.current.y + deltaYPercent,
      });

      currentPositionRef.current = nextPosition;
      setPosition(nextPosition);
    };

    const handleMouseMove = (e: MouseEvent) => {
      updatePosition(e.clientX, e.clientY);
    };

    const handleTouchMove = (e: TouchEvent) => {
      const touch = e.touches[0];
      if (touch) {
        updatePosition(touch.clientX, touch.clientY);
      }
    };

    const handleDragEnd = () => {
      savedPositionRef.current = currentPositionRef.current;
      localStorage.setItem(
        `folder-position-${href}`,
        JSON.stringify(currentPositionRef.current)
      );
      isDraggingRef.current = false;
      setIsDragging(false);
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleDragEnd);
    window.addEventListener("touchmove", handleTouchMove, { passive: true });
    window.addEventListener("touchend", handleDragEnd);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleDragEnd);
      window.removeEventListener("touchmove", handleTouchMove);
      window.removeEventListener("touchend", handleDragEnd);
    };
  }, [isDragging, href]);

  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    dragStartPos.current = { x: e.clientX, y: e.clientY };
    positionAtDragStart.current = { x: position.x, y: position.y };
    isDraggingRef.current = true;
    setIsDragging(true);
    setHasDragged(false);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    dragStartPos.current = { x: touch.clientX, y: touch.clientY };
    positionAtDragStart.current = { x: position.x, y: position.y };
    isDraggingRef.current = true;
    setIsDragging(true);
    setHasDragged(false);
  };

  const handleClick = (e: React.MouseEvent) => {
    if (hasDragged) {
      e.preventDefault();
    }
  };

  return (
    <div
      ref={elementRef}
      className="absolute cursor-grab active:cursor-grabbing select-none touch-none"
      style={{
        left: `${position.x}%`,
        top: `${position.y}%`,
        transform: "translate(-50%, -50%)",
      }}
      onMouseDown={handleMouseDown}
      onTouchStart={handleTouchStart}
    >
      <Link
        href={href}
        onClick={handleClick}
        className="flex flex-col items-center gap-1"
        {...(target && { target })}
        {...(rel && { rel })}
      >
        {children}
        {label && (
          <span className="text-xs font-mono text-foreground tracking-wide">
            {label}
          </span>
        )}
      </Link>
    </div>
  );
}
