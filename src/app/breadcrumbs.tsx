import Link from "next/link";

export type BreadcrumbItem = { label: string; href?: string };

export function Breadcrumbs({ items, className = "breadcrumbs" }: { items: BreadcrumbItem[]; className?: string }) {
  return <nav className={className} aria-label="Breadcrumbs">
    <ol>
      {items.map((item, index) => <li key={`${item.label}-${index}`}>
        {index > 0 && <span className="breadcrumb-separator" aria-hidden="true">/</span>}
        {item.href && index < items.length - 1 ? <Link href={item.href}>{item.label}</Link> : <span aria-current={index === items.length - 1 ? "page" : undefined}>{item.label}</span>}
      </li>)}
    </ol>
  </nav>;
}
