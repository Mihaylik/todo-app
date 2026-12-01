import { redirect } from "next/navigation";

import { getLists } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function IndexPage() {
  const lists = await getLists();
  if (lists.length === 0) {
    redirect("/new");
  }
  // Newest list first.
  redirect(`/lists/${lists[0].id}`);
}
