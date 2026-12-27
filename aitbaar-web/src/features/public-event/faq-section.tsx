"use client";

import { useState } from "react";
import type { EventFAQ } from "@/generated/prisma/client";
import { ChevronDown } from "lucide-react";

interface FAQSectionProps {
  faqs: EventFAQ[];
}

export function FAQSection({ faqs }: FAQSectionProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const toggleFAQ = (index: number) => {
    setOpenIndex(openIndex === index ? null : index);
  };

  return (
    <section id="faq">
      <h2 className="mb-12 text-center text-4xl font-bold">
        Frequently Asked Questions
      </h2>

      <div className="mx-auto max-w-3xl space-y-4">
        {faqs.map((faq, index) => (
          <div
            key={faq.id}
            className="overflow-hidden rounded-lg border bg-white transition-shadow hover:shadow-md"
          >
            <button
              onClick={() => toggleFAQ(index)}
              className="flex w-full items-start gap-4 p-6 text-left transition-colors hover:bg-surface/50"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand/10 text-sm font-semibold text-brand">
                {index + 1}
              </div>

              <div className="flex-1">
                <h3 className="font-semibold">{faq.question}</h3>
              </div>

              <ChevronDown
                className={`h-5 w-5 shrink-0 text-muted-foreground transition-transform ${
                  openIndex === index ? "rotate-180" : ""
                }`}
              />
            </button>

            {openIndex === index && (
              <div className="border-t bg-surface/30 px-6 py-4">
                <p className="whitespace-pre-wrap text-muted-foreground">
                  {faq.answer}
                </p>
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
