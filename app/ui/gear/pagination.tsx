import Link from "next/link";

/**
 * Prev/next page navigation for a gear category. Uses real `?page=` URLs (not
 * client state) so each page is independently linkable and crawlable for SEO.
 */
export default function Pagination({
  slot,
  page,
  totalPages,
}: {
  slot: string;
  page: number;
  totalPages: number;
}) {
  if (totalPages <= 1) return null;

  const hrefFor = (p: number) => `/backpack/${slot}?page=${p}`;
  const hasPrev = page > 1;
  const hasNext = page < totalPages;

  const base = "rounded border-2 border-[#3C0000] px-4 py-2";
  const enabled = "bg-[#896646] text-white hover:bg-[#3C0000]";
  const disabled = "pointer-events-none opacity-40";

  return (
    <nav
      aria-label="Pagination"
      className="flex items-center justify-center gap-4 py-6"
    >
      <Link
        href={hasPrev ? hrefFor(page - 1) : "#"}
        aria-disabled={!hasPrev}
        tabIndex={hasPrev ? undefined : -1}
        className={`${base} ${hasPrev ? enabled : disabled}`}
      >
        ← Prev
      </Link>
      <span className="text-sm">
        Page {page} of {totalPages}
      </span>
      <Link
        href={hasNext ? hrefFor(page + 1) : "#"}
        aria-disabled={!hasNext}
        tabIndex={hasNext ? undefined : -1}
        className={`${base} ${hasNext ? enabled : disabled}`}
      >
        Next →
      </Link>
    </nav>
  );
}
