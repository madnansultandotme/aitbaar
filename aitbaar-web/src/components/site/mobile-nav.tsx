"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { cx } from "@/components/ui";
import type { NavAction, NavLink } from "./nav-model";

export function MobileNav({ links, actions }: { links: NavLink[]; actions: NavAction[] }) {
  const pathname = usePathname();
  // Open state is tied to the page it was opened on, so navigating closes it without an effect.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const close = () => setOpenOn(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenOn(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="md:hidden">
      <button
        type="button"
        onClick={() => setOpenOn(open ? null : pathname)}
        aria-expanded={open}
        aria-controls="mobile-nav-panel"
        aria-label={open ? "Close menu" : "Open menu"}
        className="grid size-11 place-items-center rounded-md border border-line text-ink hover:bg-surface"
      >
        {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
      </button>
      {open && (
        <div id="mobile-nav-panel" className="absolute inset-x-0 top-full border-b border-line bg-white shadow-sm">
          <nav aria-label="Mobile" className="mx-auto flex max-w-6xl flex-col px-4 py-3">
            {links.map((l) => (
              <Link key={l.href} href={l.href} onClick={close} className="rounded-md px-2 py-3 text-base font-medium text-ink hover:bg-surface">
                {l.label}
              </Link>
            ))}
            <div className="mt-2 flex flex-col gap-2 border-t border-line pt-4">
              {actions.map((a) => (
                <Link
                  key={a.href}
                  href={a.href}
                  onClick={close}
                  className={cx(
                    "inline-flex min-h-11 items-center justify-center rounded-md px-4 text-sm font-semibold",
                    a.primary ? "bg-brand text-white hover:bg-brand-hover" : "border border-line text-ink hover:bg-surface",
                  )}
                >
                  {a.label}
                </Link>
              ))}
            </div>
          </nav>
        </div>
      )}
    </div>
  );
}
