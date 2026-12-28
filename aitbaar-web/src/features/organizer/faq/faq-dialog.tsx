"use client";

import { useState, useEffect } from "react";
import type { EventFAQ } from "@/generated/prisma/client";
import { ModalDialog } from "@/components/modal-dialog";
import { Button, Input, Textarea } from "@/components/ui";
import { X } from "lucide-react";
import { toast } from "sonner";

interface FAQDialogProps {
  eventId: string;
  faq: EventFAQ | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (faq: EventFAQ) => void;
}

export function FAQDialog({
  eventId,
  faq,
  open,
  onOpenChange,
  onSaved,
}: FAQDialogProps) {
  const [formData, setFormData] = useState({
    question: "",
    answer: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (faq) {
      setFormData({
        question: faq.question,
        answer: faq.answer,
      });
    } else {
      setFormData({
        question: "",
        answer: "",
      });
    }
    setErrors({});
  }, [faq, open]);

  const validate = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.question.trim()) {
      newErrors.question = "Question is required";
    }

    if (!formData.answer.trim()) {
      newErrors.answer = "Answer is required";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validate()) return;

    setIsSubmitting(true);

    try {
      let savedFaq: EventFAQ;

      if (faq) {
        // Update existing FAQ
        const res = await fetch(`/api/faqs/${faq.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(formData),
        });

        if (!res.ok) {
          const error = await res.json();
          throw new Error(error.error || "Failed to update FAQ");
        }

        savedFaq = await res.json();
      } else {
        // Create new FAQ
        const res = await fetch("/api/faqs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            eventId,
            ...formData,
          }),
        });

        if (!res.ok) {
          const error = await res.json();
          throw new Error(error.error || "Failed to create FAQ");
        }

        savedFaq = await res.json();
      }

      onSaved(savedFaq);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "An error occurred");
      setIsSubmitting(false);
    }
  };

  return (
    <ModalDialog open={open} onClose={() => onOpenChange(false)} label={faq ? "Edit FAQ" : "Add FAQ"}>
      <div className="p-5 sm:p-6">
        <div className="mb-6 flex items-center justify-between gap-4">
          <h2 className="text-xl font-semibold text-ink">{faq ? "Edit FAQ" : "Add FAQ"}</h2>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close dialog"
            className="grid size-11 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-surface hover:text-ink"
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-6">
          {/* Question */}
          <div>
            <label htmlFor="question" className="mb-1 block text-sm font-medium">
              Question <span className="text-destructive">*</span>
            </label>
            <Input
              id="question"
              required
              aria-invalid={Boolean(errors.question)}
              aria-describedby={errors.question ? "question-error" : undefined}
              value={formData.question}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, question: e.target.value }))
              }
              placeholder="What is your question?"
            />
            {errors.question && (
              <p id="question-error" role="alert" className="mt-1 text-sm text-destructive">{errors.question}</p>
            )}
          </div>

          {/* Answer */}
          <div>
            <label htmlFor="answer" className="mb-1 block text-sm font-medium">
              Answer <span className="text-destructive">*</span>
            </label>
            <Textarea
              id="answer"
              required
              aria-invalid={Boolean(errors.answer)}
              aria-describedby={errors.answer ? "answer-error" : undefined}
              value={formData.answer}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, answer: e.target.value }))
              }
              placeholder="Provide a detailed answer..."
              rows={6}
            />
            {errors.answer && (
              <p id="answer-error" role="alert" className="mt-1 text-sm text-destructive">{errors.answer}</p>
            )}
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Saving..." : faq ? "Save Changes" : "Add FAQ"}
            </Button>
          </div>
        </form>
      </div>
    </ModalDialog>
  );
}
