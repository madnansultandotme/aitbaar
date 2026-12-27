"use client";

import { useEffect, useRef, useState } from "react";

export function PageMascot() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [direction, setDirection] = useState<number>(4); // Center position (middle of 3x3 grid)
  const [isHovered, setIsHovered] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [mounted, setMounted] = useState(false);
  const dragOffset = useRef({ x: 0, y: 0 });

  // Only render on client side
  useEffect(() => {
    setMounted(true);
  }, []);

  // Load saved position from localStorage on mount
  useEffect(() => {
    if (!mounted) return;
    
    const savedPosition = localStorage.getItem("mascot-position");
    if (savedPosition) {
      try {
        setPosition(JSON.parse(savedPosition));
      } catch {
        // Invalid JSON, use default
        setPosition({ x: window.innerWidth - 104, y: window.innerHeight - 104 });
      }
    } else {
      // Default position: bottom-right
      setPosition({ x: window.innerWidth - 104, y: window.innerHeight - 104 });
    }
  }, [mounted]);

  // Track mouse movement for direction
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isDragging) return; // Don't track direction while dragging

      const container = containerRef.current;
      if (!container) return;

      const rect = container.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      const dx = e.clientX - centerX;
      const dy = e.clientY - centerY;

      // Calculate angle and map to 3x3 grid positions
      const angle = Math.atan2(dy, dx);
      const degrees = (angle * 180) / Math.PI;

      // Map angles to 3x3 grid positions (0-8)
      // Grid layout:
      // 0 1 2
      // 3 4 5
      // 6 7 8
      if (degrees >= -22.5 && degrees < 22.5) {
        setDirection(5); // Right
      } else if (degrees >= 22.5 && degrees < 67.5) {
        setDirection(8); // Down-right
      } else if (degrees >= 67.5 && degrees < 112.5) {
        setDirection(7); // Down
      } else if (degrees >= 112.5 && degrees < 157.5) {
        setDirection(6); // Down-left
      } else if ((degrees >= 157.5 && degrees <= 180) || (degrees >= -180 && degrees < -157.5)) {
        setDirection(3); // Left
      } else if (degrees >= -157.5 && degrees < -112.5) {
        setDirection(0); // Up-left
      } else if (degrees >= -112.5 && degrees < -67.5) {
        setDirection(1); // Up
      } else if (degrees >= -67.5 && degrees < -22.5) {
        setDirection(2); // Up-right
      }
    };

    window.addEventListener("mousemove", handleMouseMove);
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, [isDragging]);

  // Handle dragging
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging) return;

      const newX = e.clientX - dragOffset.current.x;
      const newY = e.clientY - dragOffset.current.y;

      // Keep within viewport bounds
      const maxX = window.innerWidth - 80;
      const maxY = window.innerHeight - 80;
      
      const clampedX = Math.max(0, Math.min(newX, maxX));
      const clampedY = Math.max(0, Math.min(newY, maxY));

      setPosition({ x: clampedX, y: clampedY });
    };

    const handleMouseUp = () => {
      if (isDragging) {
        setIsDragging(false);
        // Save position to localStorage
        localStorage.setItem("mascot-position", JSON.stringify(position));
      }
    };

    if (isDragging) {
      window.addEventListener("mousemove", handleMouseMove);
      window.addEventListener("mouseup", handleMouseUp);
    }

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [isDragging, position]);

  const handleMouseDown = (e: React.MouseEvent) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;

    dragOffset.current = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
    setIsDragging(true);
    setIsHovered(false); // Hide tooltip while dragging
  };

  // Calculate background position for the sprite
  const col = direction % 3;
  const row = Math.floor(direction / 3);
  const bgPosition = `${col * -80}px ${row * -80}px`;

  // Don't render until mounted on client
  if (!mounted) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      className={`fixed z-50 transition-transform duration-200 ${
        isDragging ? "cursor-grabbing scale-110" : "cursor-grab hover:scale-110"
      }`}
      style={{ 
        width: "80px", 
        height: "80px",
        left: `${position.x}px`,
        top: `${position.y}px`,
      }}
      onMouseEnter={() => !isDragging && setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onMouseDown={handleMouseDown}
      title="Hi! I'm Dino 🦕 (Drag me to move!)"
    >
      <div
        className="h-full w-full rounded-full shadow-lg transition-shadow duration-300 hover:shadow-xl"
        style={{
          backgroundImage: "url(/mascots/dino-directions.webp)",
          backgroundPosition: bgPosition,
          backgroundSize: "240px 240px", // 3x3 grid at 80px each = 240px
          backgroundRepeat: "no-repeat",
          imageRendering: "crisp-edges",
          pointerEvents: "none", // Let parent handle events
        }}
      />
      
      {/* Tooltip */}
      {isHovered && !isDragging && (
        <div className="absolute bottom-full left-1/2 mb-2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-gray-900 px-3 py-2 text-sm text-white shadow-lg animate-in fade-in slide-in-from-bottom-2 duration-200 pointer-events-none">
          <div className="relative">
            Hi! Drag me to move 👋
            <div className="absolute -bottom-1 left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 bg-gray-900"></div>
          </div>
        </div>
      )}

      {/* Dragging indicator */}
      {isDragging && (
        <div className="absolute -inset-2 rounded-full border-2 border-dashed border-brand/50 animate-pulse pointer-events-none" />
      )}
    </div>
  );
}
