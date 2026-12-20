"use client";

import { useState } from "react";
import { cx } from "@/lib/format";
import { MinusIcon, PlusIcon } from "../icons";

export function Accordion({ items }: { items: { title: string; content: React.ReactNode; open?: boolean }[] }) {
  const [open, setOpen] = useState<number | null>(items.findIndex((i) => i.open));
  return (
    <div className="border-t border-line">
      {items.map((it, i) => (
        <div key={it.title} className="border-b border-line">
          <button onClick={() => setOpen(open === i ? null : i)} className="flex w-full items-center justify-between py-4 text-left text-[12px] font-semibold uppercase tracking-[0.18em]" aria-expanded={open === i}>
            {it.title}
            {open === i ? <MinusIcon className="h-4 w-4" /> : <PlusIcon className="h-4 w-4" />}
          </button>
          <div className={cx("grid transition-all duration-500", open === i ? "grid-rows-[1fr] pb-5" : "grid-rows-[0fr]")}>
            <div className="overflow-hidden text-sm leading-relaxed text-ink/80">{it.content}</div>
          </div>
        </div>
      ))}
    </div>
  );
}
