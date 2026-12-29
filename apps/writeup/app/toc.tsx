"use client";

import { useEffect, useState } from "react";
import { cn } from "@ccl/ui/lib/utils";

export type TocGroup = { group: string; items: readonly (readonly [string, string])[] };

/** "On this page" rail. Highlights the section currently in view; links work without JavaScript. */
export function Toc({ groups }: { groups: readonly TocGroup[] }) {
  const ids = groups.flatMap(({ items }) => items.map(([id]) => id));
  const [active, setActive] = useState(ids[0]);

  useEffect(() => {
    const headings = ids.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => el !== null);
    const update = () => {
      // The active section is the last heading above a line a third of the way down the viewport.
      const line = window.innerHeight / 3;
      let current = headings[0]?.id;
      for (const heading of headings) if (heading.getBoundingClientRect().top <= line) current = heading.id;
      setActive(current);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
    // ids come from a static list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <nav aria-label="On this page" className="grid gap-5 text-sm">
      {groups.map(({ group, items }) => (
        <div key={group} className="grid">
          <p className="pb-2 text-xs font-medium text-muted-foreground">{group}</p>
          <ul className="grid border-l">
            {items.map(([id, label]) => (
              <li key={id}>
                <a href={`#${id}`} aria-current={active === id ? "location" : undefined}
                  className={cn("-ml-px block border-l py-1 pl-3 transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                    active === id ? "border-foreground font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}>
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}
