"use client";

import { useState } from "react";
import { Share2 } from "lucide-react";

export function ShareButton() {
  const [showModal, setShowModal] = useState(false);

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: document.title,
          url: window.location.href,
        });
      } catch (err) {
        console.log("Share cancelled");
      }
    } else {
      setShowModal(true);
    }
  };

  const copyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    alert("Link copied to clipboard!");
    setShowModal(false);
  };

  return (
    <>
      <button
        onClick={handleShare}
        className="flex w-full items-center justify-center gap-2 rounded-lg border border-line bg-white px-6 py-3 font-semibold text-ink transition-colors hover:bg-surface"
      >
        <Share2 className="size-4" />
        Share event
      </button>

      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setShowModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-line bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="mb-4 text-xl font-bold text-ink">Share this event</h3>
            <div className="rounded-lg border border-line bg-surface p-3 text-sm text-muted break-all">
              {typeof window !== "undefined" && window.location.href}
            </div>
            <button
              onClick={copyLink}
              className="mt-4 w-full rounded-lg bg-brand px-6 py-3 font-semibold text-white transition-colors hover:bg-brand/90"
            >
              Copy link
            </button>
          </div>
        </div>
      )}
    </>
  );
}
