import { isAdmin } from "@/lib/admin-auth";
import ImportWorkbench from "@/app/ui/admin/import-workbench";

type PageProps = { searchParams: Promise<{ error?: string }> };

/** Admin-only coverage + import workbench (paste WC HTML — no scraping). */
export default async function ImportPage({ searchParams }: PageProps) {
  if (!(await isAdmin())) {
    const { error } = await searchParams;
    return (
      <div className="px-4 py-10">
        <div className="max-w-sm rounded-xl border border-gold/60 bg-parchment p-6 shadow-md">
          <h1 className="font-display mb-3 text-3xl text-ink">Import / coverage</h1>
          <form action="/api/admin/login" method="post" className="flex flex-col gap-3">
            <input type="hidden" name="next" value="/account/import" />
            <input
              type="password"
              name="password"
              placeholder="Admin password"
              autoFocus
              className="rounded-md border border-gold/70 bg-white px-3 py-2 text-ink"
            />
            <button
              type="submit"
              className="rounded-md border border-gold/60 bg-rust px-4 py-2 font-display tracking-wide text-white transition-[background-color,transform] duration-150 hover:bg-ink active:scale-95 active:bg-ink"
            >
              Sign in
            </button>
            {error && <p className="text-red-800">Incorrect password.</p>}
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="px-4 py-6">
      <ImportWorkbench />
    </div>
  );
}
