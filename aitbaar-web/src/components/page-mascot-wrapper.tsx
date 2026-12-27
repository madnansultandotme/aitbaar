"use client";

import { useEffect, useRef, useState } from "react";

export function PageMascot() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [direction, setDirection] = useState<number>(4); // Center position (middle of 3x3 grid)
  const [isHovered, setIsHovered] = useState(false);

  useEffect(() => {
    // Track mouse movement to change direction
    const handleMouseMove = (e: MouseEvent) => {
      const container = containerRef.current;
      if (!container) return;

      const rect = container.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      const dx = e.clientX - centerX;
      const dy = e.clientY - centerY;
      const distance = Math.sqrt(dx * dx + dy * dy);

      // Only track if mouse is within reasonable distance (500px)
      if (distance > 500) {
        setDirection(4); // Center
        return;
      }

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
  }, []);

  // Calculate background position for the sprite
  const col = direction % 3;
  const row = Math.floor(direction / 3);
  const bgPosition = `${col * -80}px ${row * -80}px`;

  return (
    <div
      ref={containerRef}
      className="fixed bottom-6 left-6 z-50 cursor-pointer transition-transform duration-200 hover:scale-110"
      style={{ width: "80px", height: "80px" }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      title="Hi! I'm Dino 🦕"
    >
      <div
        className="h-full w-full rounded-full shadow-lg transition-shadow duration-300 hover:shadow-xl"
        style={{
          backgroundImage: "url(/mascots/dino-directions.webp)",
          backgroundPosition: bgPosition,
          backgroundSize: "240px 240px", // 3x3 grid at 80px each = 240px
          backgroundRepeat: "no-repeat",
          imageRendering: "crisp-edges",
        }}
      />
      
      {/* Tooltip */}
      {isHovered && (
        <div className="absolute bottom-full left-1/2 mb-2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-gray-900 px-3 py-2 text-sm text-white shadow-lg animate-in fade-in slide-in-from-bottom-2 duration-200">
          <div className="relative">
            Hi! I'm Dino 👋
            <div className="absolute -bottom-1 left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 bg-gray-900"></div>
          </div>
        </div>
      )}
    </div>
  );
}
