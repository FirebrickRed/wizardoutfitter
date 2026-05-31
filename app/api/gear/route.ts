import { searchGear } from "@/lib/gear/supabase-repository";
import { GEAR_PAGE_SIZE, parseGearParams } from "@/lib/gear/filter-params";

/**
 * Paged gear search for the infinite-scroll list. The first page is rendered on
 * the server (in the page); this handler serves pages 2+ as the user scrolls.
 * Filters/sort are read from the same query params the page uses.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const params = Object.fromEntries(url.searchParams);

  const slot = params.slot;
  if (!slot) {
    return Response.json({ error: "Missing slot" }, { status: 400 });
  }

  const page = Math.max(1, Number(params.page) || 1);
  const { filters, sort } = parseGearParams(params);

  const result = await searchGear(slot, filters, page, GEAR_PAGE_SIZE, sort);
  return Response.json(result);
}
