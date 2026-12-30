"use client";

import { useRouter } from "next/navigation";

export function SignOutButton() {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={async () => {
        await fetch("/api/admin/auth/logout", { method: "POST" });
        router.replace("/admin/login?reason=signed_out");
        router.refresh();
      }}
      className="inline-flex min-h-[40px] items-center rounded-full border border-white/20 px-5 text-xs font-semibold text-white hover:bg-white/5"
    >
      Sign out
    </button>
  );
}
