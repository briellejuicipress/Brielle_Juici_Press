export type AdminNavItem = {
  label: string;
  href: string;
  description: string;
  icon:
    | "overview"
    | "home"
    | "pages"
    | "motion"
    | "ads"
    | "social"
    | "calendar"
    | "brand"
    | "theme"
    | "templates"
    | "assets"
    | "orders"
    | "inventory"
    | "analytics"
    | "settings";
};

export type AdminNavSection = {
  title: string;
  items: AdminNavItem[];
};

export const ADMIN_NAV: AdminNavSection[] = [
  {
    title: "Overview",
    items: [
      {
        label: "Dashboard Overview",
        href: "/admin",
        description: "Website status, activity, and quick actions",
        icon: "overview",
      },
    ],
  },
  {
    title: "Experience Management",
    items: [
      { label: "Homepage Studio", href: "/admin/experience/homepage-studio", description: "Edit the home page experience", icon: "home" },
      { label: "Page Manager", href: "/admin/experience/page-manager", description: "Manage all public pages", icon: "pages" },
      { label: "Motion & Media", href: "/admin/experience/motion-media", description: "Media and motion settings", icon: "motion" },
      { label: "Advertisement Manager", href: "/admin/experience/advertisements", description: "Promotions and campaigns", icon: "ads" },
      { label: "Social Media Manager", href: "/admin/experience/social-media", description: "Social profiles and messaging", icon: "social" },
      { label: "Publishing Calendar", href: "/admin/experience/publishing-calendar", description: "Schedule and track content", icon: "calendar" },
    ],
  },
  {
    title: "Brand Management",
    items: [
      { label: "Brand Studio", href: "/admin/brand/brand-studio", description: "Identity, voice, and contact details", icon: "brand" },
      { label: "Theme Manager", href: "/admin/brand/theme-manager", description: "Visual theme presets", icon: "theme" },
      { label: "Template Library", href: "/admin/brand/template-library", description: "Reusable content templates", icon: "templates" },
      { label: "Asset Library", href: "/admin/brand/asset-library", description: "Images and brand files", icon: "assets" },
    ],
  },
  {
    title: "Business Operations",
    items: [
      { label: "Orders & Products", href: "/admin/operations/orders-products", description: "Products and WhatsApp order enquiries", icon: "orders" },
      { label: "Inventory & Fulfilment", href: "/admin/operations/inventory-fulfilment", description: "Stock and fulfilment checklist", icon: "inventory" },
      { label: "Analytics", href: "/admin/operations/analytics", description: "Performance and tracking setup", icon: "analytics" },
      { label: "Settings & Security", href: "/admin/operations/settings-security", description: "Access, publishing, and safeguards", icon: "settings" },
    ],
  },
];

export const ADMIN_NAV_ITEMS = ADMIN_NAV.flatMap((section) => section.items);

export function getAdminNavItem(pathname: string) {
  const exact = ADMIN_NAV_ITEMS.find((item) => item.href === pathname);
  if (exact) return exact;
  return ADMIN_NAV_ITEMS.find((item) => item.href !== "/admin" && pathname.startsWith(item.href)) ?? ADMIN_NAV_ITEMS[0];
}
