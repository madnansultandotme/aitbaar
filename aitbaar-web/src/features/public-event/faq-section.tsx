"use client";

import { useState } from "react";
import type { EventFAQ } from "@/generated/prisma/client";
import { ChevronDown } from "lucide-react";

interface FAQSectionProps {
  faqs: Array<Pick<EventFAQ, "id" | "question" | "answer">>;
}

export function FAQSection({ faqs }: FAQSectionProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const toggleFAQ = (index: number) => {
    setOpenIndex((current) => (current === index ? null : index));
  };

  return (
    <section id="faq">
      <h2 className="mb-8 text-center text-2xl font-bold tracking-tight text-ink sm:mb-10 sm:text-3xl">
        Frequently Asked Questions
      </h2>

      <div className="mx-auto max-w-3xl space-y-4">
        {faqs.map((faq, index) => (
          <div
            key={faq.id}
            className="overflow-hidden rounded-xl border border-line bg-white"
          >
            <button
              type="button"
              onClick={() => toggleFAQ(index)}
              aria-expanded={openIndex === index}
              aria-controls={`faq-answer-${faq.id}`}
              className="flex min-h-16 w-full items-start gap-4 p-4 text-left transition-colors hover:bg-surface/50 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand sm:p-5"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand/10 text-sm font-semibold text-brand">
                {index + 1}
              </div>

              <div className="flex-1">
                <h3 id={`faq-question-${faq.id}`} className="font-semibold text-ink">{faq.question}</h3>
              </div>

              <ChevronDown
                className={`size-5 shrink-0 text-muted transition-transform ${
                  openIndex === index ? "rotate-180" : ""
                }`}
                aria-hidden
              />
            </button>

            <div
              id={`faq-answer-${faq.id}`}
              role="region"
              aria-labelledby={`faq-question-${faq.id}`}
              hidden={openIndex !== index}
              className="border-t border-line bg-surface/50 px-4 py-4 sm:px-5"
            >
              <p className="whitespace-pre-wrap text-sm leading-6 text-muted">
                {faq.answer}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
