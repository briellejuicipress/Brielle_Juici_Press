import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  CheckCircle2,
  FileCode2,
  GitBranch,
  Leaf,
  Lock,
  Server,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { ADMIN_COOKIE_NAME, readAdminSession } from "@/lib/admin-auth";
import { SignOutButton } from "./sign-out-button";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Owner Console",
  robots: { index: false, follow: false },
};

/**
 * Reusable single-owner console shell for a Git-backed, static Next.js website.
 * Point `contentFiles` at your project's typed content modules and set
 * `REPO_URL` to the connected Git repository to enable one-click edit links.
 */
const REPO_URL = process.env.NEXT_PUBLIC_GIT_REPO_URL ?? "";
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "/";
const PRODUCTION_BRANCH = "main";

const contentFiles = [
  {
    title: "Site Configuration",
    description: "Brand details, hours, location, contact information, and delivery settings.",
    file: "src/data/site.ts",
  },
  {
    title: "Products & FAQs",
    description: "Catalog entries, prices, highlights, storage guidance, and FAQ content.",
    file: "src/data/products.ts",
  },
];

export default async function AdminPage() {
  const jar = await cookies();
  if (!readAdminSession(jar.get(ADMIN_COOKIE_NAME)?.value)) {
    redirect("/admin/login?reason=session_required");
  }

  return (
    <main className="min-h-dvh bg-[#050508] text-white">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#050508]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5">
              <Leaf className="h-4 w-4 text-lime-400" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-bold tracking-wide">Owner Console</p>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-neutral-500">
                Private · Single Owner
              </p>
            </div>
          </div>
          <SignOutButton />
        </div>
      </header>

      <div className="mx-auto max-w-6xl space-y-10 px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <section className="space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-neutral-300">
            <Lock className="h-3 w-3 text-lime-400" aria-hidden="true" />
            AAL2 Verified
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Website Content</h1>
          <p className="max-w-2xl text-sm leading-relaxed text-neutral-400">
            Manage this static website through typed content files committed to Git. No database,
            user accounts, or payment processing is part of the active codebase.
          </p>
        </section>

        <section aria-label="Site overview" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Public Site", value: "Live", note: "Serving static pages", icon: CheckCircle2 },
            { label: "Production Branch", value: PRODUCTION_BRANCH, note: "Auto-deploy on push", icon: GitBranch },
            { label: "Console Access", value: "Password + TOTP", note: "noindex · no-store", icon: ShieldCheck },
            { label: "Architecture", value: "Static + Git", note: "No DB · no accounts", icon: Server },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div key={card.label} className="rounded-2xl border border-white/10 bg-[#0b0b0b] p-5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                    {card.label}
                  </span>
                  <Icon className="h-4 w-4 text-lime-400" aria-hidden="true" />
                </div>
                <p className="mt-3 text-lg font-bold">{card.value}</p>
                <p className="mt-1 text-xs text-neutral-400">{card.note}</p>
              </div>
            );
          })}
        </section>

        <section className="space-y-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-lime-400">
              Content Management
            </p>
            <h2 className="mt-1 text-xl font-bold">Edit Content Files</h2>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {contentFiles.map((item) => (
              <article key={item.file} className="rounded-2xl border border-white/10 bg-[#0b0b0b] p-6">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5">
                  <FileCode2 className="h-5 w-5 text-lime-400" aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-lg font-bold">{item.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-neutral-400">{item.description}</p>
                <p className="mt-4 rounded-lg border border-white/5 bg-[#050508] px-3 py-2 font-mono text-xs text-lime-300">
                  {item.file}
                </p>
                {REPO_URL && (
                  <a
                    href={`${REPO_URL}/edit/${PRODUCTION_BRANCH}/${item.file}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-5 inline-flex min-h-[40px] items-center rounded-full bg-white px-4 text-xs font-bold text-black hover:bg-neutral-200"
                  >
                    Edit on GitHub
                  </a>
                )}
              </article>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-white/10 bg-[#0b0b0b] p-6 sm:p-8">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-lime-400">
            <Terminal className="h-4 w-4" aria-hidden="true" />
            Publishing Workflow
          </div>
          <h2 className="mt-2 text-xl font-bold">From edit to live site</h2>
          <ol className="mt-6 grid gap-4 md:grid-cols-3">
            {[
              {
                step: "01",
                title: "Edit a content file",
                body: "Update the typed values in your Git repository or local clone.",
              },
              {
                step: "02",
                title: "Validate the build",
                body: "Run typecheck and production build before publishing.",
                code: "pnpm lint && pnpm build",
              },
              {
                step: "03",
                title: "Push to publish",
                body: "Commit to the production branch; your host auto-deploys.",
                code: `git push origin ${PRODUCTION_BRANCH}`,
              },
            ].map((item) => (
              <li key={item.step} className="rounded-xl border border-white/5 bg-[#050508] p-5">
                <span className="font-mono text-xs font-bold text-lime-400">{item.step}</span>
                <h3 className="mt-2 text-sm font-bold">{item.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-neutral-400">{item.body}</p>
                {item.code && (
                  <code className="mt-3 block overflow-x-auto rounded-lg border border-white/5 bg-white/[0.03] px-3 py-2 font-mono text-[11px] text-neutral-200">
                    {item.code}
                  </code>
                )}
              </li>
            ))}
          </ol>
        </section>

        <footer className="border-t border-white/10 pt-6 text-xs text-neutral-500">
          <a href={SITE_URL} className="text-neutral-300 underline underline-offset-4 hover:text-white">
            View public site
          </a>
          {" · "}Protected by password and TOTP multi-factor authentication.
        </footer>
      </div>
    </main>
  );
}
