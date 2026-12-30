/** Only allow same-origin, internal /admin destinations. */
export function safeAdminRedirect(value?: string | null): string {
  if (!value || !value.startsWith("/admin")) return "/admin";
  if (value.startsWith("/admin/login") || value.startsWith("//")) return "/admin";
  return value;
}
