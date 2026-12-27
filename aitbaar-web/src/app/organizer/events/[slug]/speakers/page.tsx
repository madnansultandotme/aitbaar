import { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "@/lib/auth/auth";
import { db } from "@/lib/db/client";
import { SpeakersManager } from "@/features/organizer/speakers/speakers-manager";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const event = await db.event.findUnique({
    where: { slug },
    select: { name: true },
  });

  return {
    title: event ? `Speakers - ${event.name}` : "Speakers",
  };
}

export default async function SpeakersPage({ params }: PageProps) {
  const { slug } = await params;
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    redirect("/login");
  }

  const event = await db.event.findUnique({
    where: { slug },
    include: {
      speakers: {
        orderBy: { position: "asc" },
      },
    },
  });

  if (!event) {
    notFound();
  }

  // Only event creator or admin can manage speakers
  if (event.createdById !== session.user.id && session.user.role !== "ADMIN") {
    notFound();
  }

  return <SpeakersManager event={event} speakers={event.speakers} />;
}
