import { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "@/lib/auth/auth";
import { db } from "@/lib/db/client";
import { FAQManager } from "@/features/organizer/faq/faq-manager";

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
    title: event ? `FAQ - ${event.name}` : "FAQ",
  };
}

export default async function FAQPage({ params }: PageProps) {
  const { slug } = await params;
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    redirect("/login");
  }

  const event = await db.event.findUnique({
    where: { slug },
    include: {
      faqs: {
        orderBy: { position: "asc" },
      },
    },
  });

  if (!event) {
    notFound();
  }

  // Only event creator or admin can manage FAQ
  if (event.createdById !== session.user.id && session.user.role !== "ADMIN") {
    notFound();
  }

  return <FAQManager event={event} faqs={event.faqs} />;
}
