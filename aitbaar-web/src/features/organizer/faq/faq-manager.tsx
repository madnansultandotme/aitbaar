"use client";

import { useState } from "react";
import type { Event, EventFAQ } from "@/generated/prisma/client";
import { Button } from "@/components/ui";
import { FAQCard } from "./faq-card";
import { FAQDialog } from "./faq-dialog";
import { Plus } from "lucide-react";

interface FAQManagerProps {
  event: Event;
  faqs: EventFAQ[];
}

export function FAQManager({ event, faqs: initialFaqs }: FAQManagerProps) {
  const [faqs, setFaqs] = useState<EventFAQ[]>(initialFaqs);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingFaq, setEditingFaq] = useState<EventFAQ | null>(null);

  const handleAddClick = () => {
    setEditingFaq(null);
    setDialogOpen(true);
  };

  const handleEditClick = (faq: EventFAQ) => {
    setEditingFaq(faq);
    setDialogOpen(true);
  };

  const handleFaqSaved = (faq: EventFAQ) => {
    if (editingFaq) {
      // Update existing
      setFaqs((prev) => prev.map((f) => (f.id === faq.id ? faq : f)));
    } else {
      // Add new
      setFaqs((prev) => [...prev, faq]);
    }
    setDialogOpen(false);
    setEditingFaq(null);
  };

  const handleFaqDeleted = (faqId: string) => {
    setFaqs((prev) => prev.filter((f) => f.id !== faqId));
  };

  return (
    <div className="container mx-auto max-w-4xl px-4 py-8">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">{event.name}</h1>
          <p className="mt-2 text-muted-foreground">
            Manage frequently asked questions
          </p>
        </div>
        <Button onClick={handleAddClick}>
          <Plus className="mr-2 h-4 w-4" />
          Add FAQ
        </Button>
      </div>

      {faqs.length === 0 ? (
        <div className="rounded-lg border border-dashed p-12 text-center">
          <p className="mb-4 text-lg text-muted-foreground">
            No FAQs added yet
          </p>
          <Button onClick={handleAddClick} variant="secondary">
            <Plus className="mr-2 h-4 w-4" />
            Add Your First FAQ
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {faqs.map((faq, index) => (
            <FAQCard
              key={faq.id}
              faq={faq}
              index={index + 1}
              onEdit={() => handleEditClick(faq)}
              onDelete={handleFaqDeleted}
            />
          ))}
        </div>
      )}

      <FAQDialog
        eventId={event.id}
        faq={editingFaq}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onSaved={handleFaqSaved}
      />
    </div>
  );
}
