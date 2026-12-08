"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { slug: "", label: "Overview" },
  { slug: "leads", label: "Leads" },
  { slug: "pricing", label: "Pricing" },
  { slug: "reviews", label: "Reviews" },
  { slug: "financials", label: "Financials" },
];

export function PropertyNav({
  propertyId,
  propertyName,
  hideTitle = false,
}: {
  propertyId: string;
  propertyName: string;
  hideTitle?: boolean;
}) {
  const pathname = usePathname();
  const base = `/properties/${propertyId}`;

  return (
    <header className="prop-nav reveal">
      <Link href="/" className="back-link">
        ← All properties
      </Link>
      {hideTitle ? null : <h1 className="prop-title">{propertyName}</h1>}
      <nav className="prop-tabs" aria-label="Property modules">
        {links.map((l) => {
          const href = l.slug ? `${base}/${l.slug}` : base;
          const active =
            l.slug === "" ? pathname === base : pathname.startsWith(href);
          return (
            <Link
              key={l.slug || "overview"}
              href={href}
              className="prop-tab"
              aria-current={active ? "page" : undefined}
            >
              {l.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
