import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  FileCode2,
  GitBranch,
  Globe,
  Leaf,
  Lock,
  Package,
  Server,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { SITE_CONFIG, SITE_URL } from "@/data/site";
import { ADMIN_COOKIE_NAME, readAdminSession } from "@/lib/admin-auth";
import { SignOutButton } from "./sign-out-button";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Owner Console",
  robots: { index: false, follow: false },
};

const REPO_URL = "https://github.com/briellejuicipress/Brielle_Juici_Press";
const VERCEL_URL = "https://vercel.com/briellejuicipress/brielle-juici-press-website";

const contentFiles = [
  {
    title: "Site Configuration",
    description: "Everything customers see about the business, navigation, and ordering.",
    file: "src/data/site.ts",
    icon: FileCode2,
    fields: ["Brand name & description", "Hours & location", "Phone, WhatsApp & email", "Delivery fee & threshold"],
  },
  {
    title: "Products & FAQs",
    description: "The catalog, pricing, craft highlights, storage guidance, and answers.",
    file: "src/data/products.ts",
    icon: Package,
    fields: ["Festive boxes & prices", "Signature blends", "Craft highlights", "Storage tips & FAQs"],
  },
];

const workflow = [
  {
    step: "01",
    title: "Edit a content file",
    body: "Open the file in GitHub (or clone the repo locally) and update the typed values. No page layouts need to change.",
  },
  {
    step: "02",
    title: "Validate the build",
    body: "Run the typecheck and production build to catch mistakes before publishing.",
    code: "pnpm lint && pnpm build",
  },
  {
    step: "03",
    title: "Push to publish",
    body: "Commit to main and push. Vercel detects the push and redeploys briellejuicipress.com automatically.",
    code: "git push origin main",
  },
];

const quickLinks = [
  { label: "Live Website", href: SITE_URL, icon: Globe },
  { label: "GitHub Repository", href: REPO_URL, icon: GitBranch },
  { label: "Vercel Project", href: VERCEL_URL, icon: Server },
  { label: "Templates Library", href: `${REPO_URL}/tree/main/templates`, icon: BookOpen },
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
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/5">
              <Leaf className="h-4 w-4 text-lime-400" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold tracking-wide">{SITE_CONFIG.brandName}</p>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-neutral-500">
                Owner Console
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <span className="hidden items-center gap-1.5 rounded-full border border-lime-400/25 bg-lime-400/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-lime-300 sm:inline-flex">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              AAL2 Verified
            </span>
            <SignOutButton />
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl space-y-12 px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <section className="space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-neutral-300">
            <Lock className="h-3 w-3 text-lime-400" aria-hidden="true" />
            Single Owner · Private
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Website Content</h1>
          <p className="max-w-2xl text-sm leading-relaxed text-neutral-400">
            Manage the public website through two typed content files. Edits are committed to Git,
            verified by the build, and published automatically by Vercel — no database, user accounts,
            or payment processing involved.
          </p>
        </section>

        <section aria-label="Site overview" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-white/10 bg-[#0b0b0b] p-5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                Public Site
              </span>
              <CheckCircle2 className="h-4 w-4 text-lime-400" aria-hidden="true" />
            </div>
            <p className="mt-3 text-lg font-bold text-lime-300">Live</p>
            <a
              href={SITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 inline-flex items-center gap-1 text-xs text-neutral-400 hover:text-white"
            >
              briellejuicipress.com
              <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
            </a>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0b0b0b] p-5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                Production Branch
              </span>
              <GitBranch className="h-4 w-4 text-neutral-400" aria-hidden="true" />
            </div>
            <p className="mt-3 font-mono text-lg font-bold">main</p>
            <p className="mt-1 text-xs text-neutral-400">Auto-deploy on every push</p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0b0b0b] p-5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                Console Access
              </span>
              <ShieldCheck className="h-4 w-4 text-neutral-400" aria-hidden="true" />
            </div>
            <p className="mt-3 text-lg font-bold">Password + TOTP</p>
            <p className="mt-1 text-xs text-neutral-400">Single owner · noindex protected</p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0b0b0b] p-5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                Architecture
              </span>
              <Server className="h-4 w-4 text-neutral-400" aria-hidden="true" />
            </div>
            <p className="mt-3 text-lg font-bold">Static + Git</p>
            <p className="mt-1 text-xs text-neutral-400">No database · no accounts · no payments</p>
          </div>
        </section>

        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-lime-400">
                Content Management
              </p>
              <h2 className="mt-1 text-xl font-bold">Edit Content Files</h2>
            </div>
            <p className="text-xs text-neutral-500">TypeScript objects · validated at build time</p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {contentFiles.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.file}
                  className="flex flex-col rounded-2xl border border-white/10 bg-[#0b0b0b] p-6 transition-colors hover:border-white/20"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5">
                      <Icon className="h-5 w-5 text-lime-400" aria-hidden="true" />
                    </span>
                    <span className="rounded-full border border-white/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                      Typed file
                    </span>
                  </div>
                  <h3 className="mt-4 text-lg font-bold">{item.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-neutral-400">{item.description}</p>
                  <p className="mt-4 rounded-lg border border-white/5 bg-[#050508] px-3 py-2 font-mono text-xs text-lime-300">
                    {item.file}
                  </p>
                  <ul className="mt-4 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {item.fields.map((field) => (
                      <li key={field} className="flex items-center gap-2 text-xs text-neutral-300">
                        <span className="h-1 w-1 shrink-0 rounded-full bg-lime-400" aria-hidden="true" />
                        {field}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-6 flex flex-wrap gap-2 pt-1">
                    <a
                      href={`${REPO_URL}/edit/main/${item.file}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-white px-4 text-xs font-bold text-black transition-colors hover:bg-neutral-200"
                    >
                      Edit on GitHub
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                    <a
                      href={`${REPO_URL}/blob/main/${item.file}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-white/15 px-4 text-xs font-semibold text-neutral-200 transition-colors hover:bg-white/5 hover:text-white"
                    >
                      View file
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section className="rounded-2xl border border-white/10 bg-[#0b0b0b] p-6 sm:p-8">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-lime-400">
            <Terminal className="h-4 w-4" aria-hidden="true" />
            Publishing Workflow
          </div>
          <h2 className="mt-2 text-xl font-bold">From edit to live site in one push</h2>
          <ol className="mt-6 grid gap-4 md:grid-cols-3">
            {workflow.map((item) => (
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

        <section className="space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-[0.2em] text-neutral-400">Quick Links</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {quickLinks.map((link) => {
              const Icon = link.icon;
              return (
                <a
                  key={link.label}
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0b0b0b] px-4 py-3.5 text-xs font-semibold text-neutral-200 transition-colors hover:border-white/25 hover:bg-white/5 hover:text-white"
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 text-neutral-400 group-hover:text-lime-400" aria-hidden="true" />
                    {link.label}
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-neutral-500 group-hover:text-white" aria-hidden="true" />
                </a>
              );
            })}
          </div>
        </section>

        <footer className="border-t border-white/10 pt-6 text-xs leading-relaxed text-neutral-500">
          Protected by password and TOTP multi-factor authentication. This console is excluded from
          search indexing and caching. Archived auth, user-data, and payment templates are preserved in{" "}
          <a
            href={`${REPO_URL}/tree/main/templates`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-neutral-300 underline underline-offset-4 hover:text-white"
          >
            templates/
          </a>{" "}
          for reuse in future projects.
        </footer>
      </div>
    </main>
  );
}
