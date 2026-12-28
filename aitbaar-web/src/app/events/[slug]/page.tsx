import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { eventPublicPath } from "@/lib/qr";
import { getPublicEvent } from "@/server/services/organizer-profile.service";

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const data = await getPublicEvent((await params).slug);
  if (!data) return { title: "Event not found" };
  return {
    title: `${data.event.name} · ${data.organizer.displayName}`,
    description: data.event.description?.slice(0, 160) ?? `${data.event.name}, hosted by ${data.organizer.displayName}.`,
  };
}

/** Legacy event URLs redirect to the canonical, explicitly public event route. */
export default async function LegacyEventPage({ params }: PageProps) {
  const data = await getPublicEvent((await params).slug);
  if (!data) notFound();
  redirect(eventPublicPath(data.organizer.slug, data.event.slug));
}
