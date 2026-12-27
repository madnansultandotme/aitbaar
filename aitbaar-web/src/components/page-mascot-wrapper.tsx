"use client";

import { useEffect, useRef, useState } from "react";

type Direction = "idle" | "left" | "right" | "up" | "down";
type Reaction = "wave" | "happy" | "curious";

export function PageMascot() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [currentDirection, setCurrentDirection] = useState<Direction>("idle");
  const [currentReaction, setCurrentReaction] = useState<Reaction | null>(null);
  const [isHovered, setIsHovered] = useState(false);
  const [images, setImages] = useState<{
    directions: HTMLImageElement | null;
    reactions: HTMLImageElement | null;
  }>({ directions: null, reactions: null });
  
  const mousePosition = useRef({ x: 0, y: 0 });
  const mascotPosition = { x: 60, y: window.innerHeight - 100 }; // Bottom-left corner

  // Load sprite sheets
  useEffect(() => {
    const directionsImg = new Image();
    directionsImg.src = "/mascots/dino-directions.webp";
    directionsImg.onload = () => {
      setImages((prev) => ({ ...prev, directions: directionsImg }));
    };

    const reactionsImg = new Image();
    reactionsImg.src = "/mascots/dino-reactions.webp";
    reactionsImg.onload = () => {
      setImages((prev) => ({ ...prev, reactions: reactionsImg }));
    };
  }, []);

  // Track mouse position
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      mousePosition.current = { x: e.clientX, y: e.clientY };
      
      // Calculate direction to mouse
      const dx = e.clientX - mascotPosition.x;
      const dy = e.clientY - mascotPosition.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      
      // Only react if mouse is reasonably close (within 300px)
      if (distance < 300) {
        const angle = Math.atan2(dy, dx);
        const degrees = (angle * 180) / Math.PI;
        
        if (degrees > -45 && degrees <= 45) {
          setCurrentDirection("right");
        } else if (degrees > 45 && degrees <= 135) {
          setCurrentDirection("down");
        } else if (degrees > 135 || degrees <= -135) {
          setCurrentDirection("left");
        } else {
          setCurrentDirection("up");
        }
      } else {
        setCurrentDirection("idle");
      }
    };

    window.addEventListener("mousemove", handleMouseMove);
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, []);

  // Random reactions when hovered
  useEffect(() => {
    if (isHovered) {
      const reactions: Reaction[] = ["wave", "happy", "curious"];
      const randomReaction = reactions[Math.floor(Math.random() * reactions.length)];
      setCurrentReaction(randomReaction);
      
      const timer = setTimeout(() => {
        setCurrentReaction(null);
      }, 1500);
      
      return () => clearTimeout(timer);
    }
  }, [isHovered]);

  // Draw mascot on canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !images.directions) return;
    
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    
    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Draw sprite (simplified - actual sprite sheet would need frame calculations)
    // For now, draw the entire sprite as a simple character
    ctx.drawImage(images.directions, 0, 0, 80, 80);
    
    // Add a simple shadow
    ctx.shadowColor = "rgba(0, 0, 0, 0.1)";
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 5;
  }, [images, currentDirection, currentReaction]);

  return (
    <div
      className="fixed bottom-6 left-6 z-50 cursor-pointer transition-transform duration-300 hover:scale-110"
      style={{ width: "80px", height: "80px" }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      title="Hi! I'm Dino, your Aitbaar companion 🦕"
    >
      {/* Fallback with emoji if sprites not loaded */}
      {!images.directions ? (
        <div className="flex h-full w-full items-center justify-center rounded-full bg-gradient-to-br from-green-100 to-green-50 shadow-lg transition-all duration-300 hover:shadow-xl">
          <span className="text-4xl animate-bounce">🦕</span>
        </div>
      ) : (
        <canvas
          ref={canvasRef}
          width={80}
          height={80}
          className="rounded-full shadow-lg transition-shadow duration-300 hover:shadow-xl"
        />
      )}
      
      {/* Tooltip on hover */}
      {isHovered && (
        <div className="absolute bottom-full left-1/2 mb-2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-gray-900 px-3 py-2 text-sm text-white shadow-lg">
          <div className="relative">
            Hi! Need help? 👋
            <div className="absolute -bottom-1 left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 bg-gray-900"></div>
          </div>
        </div>
      )}
    </div>
  );
}
