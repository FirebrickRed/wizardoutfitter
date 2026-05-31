import { redirect } from "next/navigation";

// /backpack has no content of its own — send it to the first gear category.
export default function BackpackIndexPage() {
  redirect("/backpack/hats");
}
