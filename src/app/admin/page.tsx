import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ADMIN_COOKIE_NAME, readAdminSession } from "@/lib/admin-auth";
import { SignOutButton } from "./sign-out-button";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Owner Console", robots: { index: false, follow: false } };

/**
 * Minimal protected console shell.
 * Extend this with content editors from `src/lib/content-store.ts` (see README).
 */
export default async function AdminPage() {
  const jar = await cookies();
  if (!readAdminSession(jar.get(ADMIN_COOKIE_NAME)?.value)) {
    redirect("/admin/login?reason=session_required");
  }

  return (
    <main className="mx-auto max-w-4xl space-y-8 px-4 py-14 text-white">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-lime-400">
            Single Owner Console
          </p>
          <h1 className="mt-1 text-3xl font-extrabold">Website Content</h1>
        </div>
        <SignOutButton />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {[
          { title: "Site Configuration", file: "src/data/site.ts", note: "Brand, hours, contact, delivery" },
          { title: "Products & FAQs", file: "src/data/products.ts", note: "Boxes, blends, highlights, FAQs" },
        ].map((item) => (
          <div key={item.file} className="rounded-2xl border border-white/10 bg-[#0b0b0b] p-6">
            <h2 className="text-base font-bold">{item.title}</h2>
            <p className="mt-1 font-mono text-xs text-lime-400">{item.file}</p>
            <p className="mt-3 text-xs text-neutral-400">{item.note}</p>
          </div>
        ))}
      </div>

      <p className="text-xs leading-relaxed text-neutral-500">
        Recommended management model: edit the typed content files above, validate with{" "}
        <code>pnpm lint &amp;&amp; pnpm build</code>, and commit to the connected Git repo so Vercel
        automatically redeploys. No database, user accounts, or payment processing required.
      </p>
    </main>
  );
}

