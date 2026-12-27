"use client";

import { useEffect, useState } from "react";
import { Brand } from "./ui";

export function LoadingScreen() {
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    // Hide loading screen after content is loaded
    const timer = setTimeout(() => {
      setIsVisible(false);
    }, 1500);

    return () => clearTimeout(timer);
  }, []);

  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-white">
      {/* Logo */}
      <div className="relative">
        <div className="mb-8 flex flex-col items-center gap-4">
          <Brand />
          <div className="text-center">
            <div className="mb-2 text-sm font-medium text-muted-foreground">
              Loading...
            </div>
            {/* Wave Animation */}
            <div className="flex items-center justify-center gap-1">
              <div
                className="h-2 w-2 rounded-full bg-brand animate-wave"
                style={{ animationDelay: "0ms" }}
              />
              <div
                className="h-2 w-2 rounded-full bg-brand animate-wave"
                style={{ animationDelay: "150ms" }}
              />
              <div
                className="h-2 w-2 rounded-full bg-brand animate-wave"
                style={{ animationDelay: "300ms" }}
              />
            </div>
          </div>
        </div>

        {/* Circular wave effect */}
        <div className="absolute -inset-16 -z-10">
          <div className="absolute inset-0 animate-ping rounded-full bg-brand/5" />
          <div
            className="absolute inset-0 animate-ping rounded-full bg-brand/10"
            style={{ animationDelay: "0.5s" }}
          />
        </div>
      </div>
    </div>
  );
}
