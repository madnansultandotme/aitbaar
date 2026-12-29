"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cx } from "@/components/ui";
import type { NavAction, NavLink } from "./nav-model";

export function MobileNav({ links, actions }: { links: NavLink[]; actions: NavAction[] }) {
  const pathname = usePathname();
  const triggerRef = useRef<HTMLButtonElement>(null);
  // Open state is tied to the page it was opened on, so navigating closes it without an effect.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const close = () => setOpenOn(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenOn(null);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="xl:hidden">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpenOn(open ? null : pathname)}
        aria-expanded={open}
        aria-controls="mobile-nav-panel"
        aria-label={open ? "Close menu" : "Open menu"}
        className="grid size-11 place-items-center rounded-lg border border-line text-ink transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
      </button>
      {open && (
        <div id="mobile-nav-panel" className="absolute inset-x-0 top-full border-b border-line bg-white shadow-sm">
          <nav aria-label="Mobile navigation" className="mx-auto flex max-w-7xl flex-col px-4 py-3 lg:px-8">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={close}
                aria-current={pathname === l.href || (l.href !== "/" && pathname.startsWith(`${l.href}/`)) ? "page" : undefined}
                className="min-h-11 rounded-md px-2 py-3 text-base font-medium text-ink transition-colors hover:bg-surface aria-[current=page]:bg-brand-soft aria-[current=page]:text-brand"
              >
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
