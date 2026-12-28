"use client";

import { useState, useEffect } from "react";
import type { EventFAQ } from "@/generated/prisma/client";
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

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg bg-white p-6 shadow-xl">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-2xl font-bold">{faq ? "Edit FAQ" : "Add FAQ"}</h2>
          <button
            onClick={() => onOpenChange(false)}
            className="text-muted-foreground hover:text-foreground"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Question */}
          <div>
            <label htmlFor="question" className="mb-1 block text-sm font-medium">
              Question <span className="text-destructive">*</span>
            </label>
            <Input
              id="question"
              value={formData.question}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, question: e.target.value }))
              }
              placeholder="What is your question?"
            />
            {errors.question && (
              <p className="mt-1 text-sm text-destructive">{errors.question}</p>
            )}
          </div>

          {/* Answer */}
          <div>
            <label htmlFor="answer" className="mb-1 block text-sm font-medium">
              Answer <span className="text-destructive">*</span>
            </label>
            <Textarea
              id="answer"
              value={formData.answer}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, answer: e.target.value }))
              }
              placeholder="Provide a detailed answer..."
              rows={6}
            />
            {errors.answer && (
              <p className="mt-1 text-sm text-destructive">{errors.answer}</p>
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
    </div>
  );
}
