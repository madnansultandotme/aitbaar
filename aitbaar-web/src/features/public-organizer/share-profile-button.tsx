"use client";

import { useState } from "react";
import { Share2, Check } from "lucide-react";
import { Button } from "@/components/ui";

export function ShareProfileButton() {
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: document.title,
          url: window.location.href,
        });
      } else {
        await navigator.clipboard.writeText(window.location.href);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch (err) {
      // User cancelled or error occurred
      console.error("Share failed:", err);
    }
  };

  return (
    <Button variant="secondary" onClick={handleShare}>
      {copied ? (
        <>
          <Check className="size-4" aria-hidden />
          Copied!
        </>
      ) : (
        <>
          <Share2 className="size-4" aria-hidden />
          Share profile
        </>
      )}
    </Button>
  );
}
