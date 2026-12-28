"use client";

import { useState } from "react";
import type { EventFAQ } from "@/generated/prisma/client";
import { Button } from "@/components/ui";
import { Edit2, Trash2, ChevronDown } from "lucide-react";
import { toast } from "sonner";

interface FAQCardProps {
  faq: EventFAQ;
  index: number;
  onEdit: () => void;
  onDelete: (id: string) => void;
}

export function FAQCard({ faq, index, onEdit, onDelete }: FAQCardProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async () => {
    if (!confirm(`Delete this FAQ?`)) {
      return;
    }

    setIsDeleting(true);
    try {
      const res = await fetch(`/api/faqs/${faq.id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || "Failed to delete FAQ");
      }

      onDelete(faq.id);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to delete FAQ");
      setIsDeleting(false);
    }
  };

  return (
    <div className="rounded-lg border bg-white">
      <div className="flex items-start gap-4 p-4">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand/10 text-sm font-semibold text-brand">
          {index}
        </div>

        <div className="flex-1 min-w-0">
          <button
            onClick={() => setIsOpen(!isOpen)}
            className="w-full text-left"
          >
            <div className="flex items-start gap-2">
              <h3 className="flex-1 font-semibold">{faq.question}</h3>
              <ChevronDown
                className={`h-5 w-5 shrink-0 text-muted-foreground transition-transform ${
                  isOpen ? "rotate-180" : ""
                }`}
              />
            </div>
          </button>

          {isOpen && (
            <div className="mt-3 text-sm text-muted-foreground whitespace-pre-wrap">
              {faq.answer}
            </div>
          )}
        </div>

        <div className="flex gap-2">
          <Button
            variant="ghost"
            onClick={onEdit}
            className="!h-8 !w-8 !min-h-0 !p-0"
          >
            <Edit2 className="h-4 w-4" />
          </Button>
          <Button
            variant="danger"
            onClick={handleDelete}
            disabled={isDeleting}
            className="!h-8 !w-8 !min-h-0 !p-0"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
