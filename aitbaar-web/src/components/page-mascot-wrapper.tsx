"use client";

import dynamic from "next/dynamic";

// Dynamically import the Mascot component with no SSR
const Mascot = dynamic(
  () => import("page-mascot").then((mod) => mod.Mascot),
  { ssr: false }
);

export function PageMascot() {
  return (
    <Mascot
      directions="/mascots/dino-directions.webp"
      reactions="/mascots/dino-reactions.webp"
    />
  );
}
