import { z } from "zod";

export const ADMIN_STATE_BLOB_PATH = "admin-state.json";

const iso = z.string().max(40);

const activitySchema = z.object({
  id: z.string().min(1).max(80),
  at: iso,
  area: z.string().min(1).max(80),
  message: z.string().min(1).max(240),
  kind: z.enum(["publish", "content", "media", "operations", "settings", "system"]).default("system"),
});

const noteSchema = z.object({
  id: z.string().min(1).max(80),
  createdAt: iso,
  title: z.string().trim().min(1).max(140),
  body: z.string().trim().max(1000).default(""),
  status: z.enum(["open", "done"]).default("open"),
});

const campaignSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().trim().min(1).max(120),
  placement: z.enum(["homepage_hero", "homepage_banner", "products_top", "sitewide_banner"]).default("homepage_hero"),
  status: z.enum(["draft", "active", "paused", "scheduled"]).default("draft"),
  headline: z.string().trim().max(160).default(""),
  body: z.string().trim().max(500).default(""),
  ctaLabel: z.string().trim().max(60).default(""),
  ctaHref: z.string().trim().max(300).default("/products"),
  startsAt: z.string().max(40).default(""),
  endsAt: z.string().max(40).default(""),
  notes: z.string().trim().max(500).default(""),
});

const socialProfileSchema = z.object({
  id: z.string().min(1).max(80),
  platform: z.enum(["instagram", "facebook", "tiktok", "x", "youtube", "whatsapp"]),
  handle: z.string().trim().max(120).default(""),
  url: z.string().trim().max(400).default(""),
  active: z.boolean().default(true),
});

const calendarItemSchema = z.object({
  id: z.string().min(1).max(80),
  title: z.string().trim().min(1).max(140),
  date: z.string().trim().min(1).max(40),
  channel: z.enum(["website", "instagram", "facebook", "tiktok", "whatsapp", "email"]).default("website"),
  status: z.enum(["planned", "in_progress", "ready", "published"]).default("planned"),
  owner: z.string().trim().max(80).default("Owner"),
  notes: z.string().trim().max(800).default(""),
});

const orderSchema = z.object({
  id: z.string().min(1).max(80),
  createdAt: iso,
  customerName: z.string().trim().min(1).max(120),
  phone: z.string().trim().max(40).default(""),
  channel: z.enum(["whatsapp", "phone", "email", "instagram", "walk_in"]).default("whatsapp"),
  items: z.string().trim().min(1).max(500),
  totalGhs: z.number().min(0).max(1000000).default(0),
  status: z.enum(["new", "confirmed", "preparing", "fulfilled", "cancelled"]).default("new"),
  fulfilment: z.enum(["pickup", "delivery"]).default("delivery"),
  notes: z.string().trim().max(800).default(""),
});

const inventoryItemSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().trim().min(1).max(140),
  category: z.enum(["ingredient", "packaging", "finished_product", "supply"]).default("finished_product"),
  stockLevel: z.number().min(0).max(100000).default(0),
  unit: z.string().trim().max(30).default("units"),
  reorderPoint: z.number().min(0).max(100000).default(0),
  status: z.enum(["in_stock", "low_stock", "out_of_stock"]).default("in_stock"),
  notes: z.string().trim().max(500).default(""),
});

const templateSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().trim().min(1).max(120),
  type: z.enum(["homepage_hero", "promo_banner", "social_post", "whatsapp_reply", "email_reply"]).default("promo_banner"),
  content: z.string().trim().min(1).max(2000),
  updatedAt: iso,
});

export const adminStateSchema = z.object({
  version: z.literal(1),
  updatedAt: iso,
  brandProfile: z.object({
    mission: z.string().trim().max(500).default("Deliver premium, 100% cold-pressed juices that make healthy living effortless in Accra."),
    voice: z.string().trim().max(500).default("Premium, warm, trustworthy, and refreshingly clear."),
    primaryColor: z.string().trim().max(30).default("#A3E635"),
    secondaryColor: z.string().trim().max(30).default("#FFFFFF"),
    backgroundColor: z.string().trim().max(30).default("#050508"),
    logoUsageNotes: z.string().trim().max(500).default("Use the BRIELLE wordmark with generous spacing on dark backgrounds. Keep the leaf mark clear and legible."),
  }),
  theme: z.object({
    activeTheme: z.enum(["signature_dark", "fresh_light", "campaign_lime"]).default("signature_dark"),
    motionEnabled: z.boolean().default(true),
    reducedMotionRespect: z.boolean().default(true),
    announcementBarEnabled: z.boolean().default(false),
    announcementText: z.string().trim().max(180).default("Free Accra delivery on orders over GH₵ 150."),
  }),
  social: z.object({
    whatsappDefaultMessage: z.string().trim().max(300).default("Hello BRIELLE JUICI PRESS, I would like to place an order."),
    instagramUrl: z.string().trim().max(400).default(""),
    facebookUrl: z.string().trim().max(400).default(""),
    tiktokUrl: z.string().trim().max(400).default(""),
    xUrl: z.string().trim().max(400).default(""),
    profiles: z.array(socialProfileSchema).default([]),
  }),
  campaigns: z.array(campaignSchema).default([]),
  calendar: z.array(calendarItemSchema).default([]),
  orders: z.array(orderSchema).default([]),
  inventory: z.array(inventoryItemSchema).default([]),
  templates: z.array(templateSchema).default([]),
  notifications: z.array(noteSchema).default([]),
  approvals: z.array(z.object({
    id: z.string().min(1).max(80),
    createdAt: iso,
    title: z.string().trim().min(1).max(140),
    page: z.string().trim().max(80).default("Website"),
    status: z.enum(["pending","approved","rejected"]).default("pending"),
    notes: z.string().trim().max(800).default(""),
  })).default([]),
  analytics: z.object({
    gaMeasurementId: z.string().trim().max(60).default(""),
    searchConsoleProperty: z.string().trim().max(200).default(""),
    monthlyVisitorsNote: z.string().trim().max(120).default(""),
    monthlyOrdersNote: z.string().trim().max(120).default(""),
    topChannelNote: z.string().trim().max(120).default(""),
  }).default({ gaMeasurementId: "", searchConsoleProperty: "", monthlyVisitorsNote: "", monthlyOrdersNote: "", topChannelNote: "" }),
  fulfilmentTasks: z.array(z.object({
    id: z.string().min(1).max(80),
    title: z.string().trim().min(1).max(160),
    status: z.enum(["pending","in_progress","done"]).default("pending"),
    dueDate: z.string().trim().max(40).default(""),
    notes: z.string().trim().max(500).default(""),
  })).default([]),
  activity: z.array(activitySchema).default([]),
});

export type AdminState = z.infer<typeof adminStateSchema>;
export type AdminCampaign = z.infer<typeof campaignSchema>;
export type AdminCalendarItem = z.infer<typeof calendarItemSchema>;
export type AdminOrder = z.infer<typeof orderSchema>;
export type AdminInventoryItem = z.infer<typeof inventoryItemSchema>;
export type AdminTemplate = z.infer<typeof templateSchema>;
export type AdminActivity = z.infer<typeof activitySchema>;
export type AdminNotification = z.infer<typeof noteSchema>;

const now = "2026-01-01T00:00:00.000Z";

export const DEFAULT_ADMIN_STATE: AdminState = {
  version: 1,
  updatedAt: now,
  brandProfile: {
    mission: "Deliver premium, 100% cold-pressed juices that make healthy living effortless in Accra.",
    voice: "Premium, warm, trustworthy, and refreshingly clear.",
    primaryColor: "#A3E635",
    secondaryColor: "#FFFFFF",
    backgroundColor: "#050508",
    logoUsageNotes: "Use the BRIELLE wordmark with generous spacing on dark backgrounds. Keep the leaf mark clear and legible.",
  },
  theme: {
    activeTheme: "signature_dark",
    motionEnabled: true,
    reducedMotionRespect: true,
    announcementBarEnabled: false,
    announcementText: "Free Accra delivery on orders over GH₵ 150.",
  },
  social: {
    whatsappDefaultMessage: "Hello BRIELLE JUICI PRESS, I would like to place an order.",
    instagramUrl: "",
    facebookUrl: "",
    tiktokUrl: "",
    xUrl: "",
    profiles: [
      { id: "social-whatsapp", platform: "whatsapp", handle: "+233593953835", url: "https://wa.me/233593953835", active: true },
      { id: "social-instagram", platform: "instagram", handle: "@briellejuicipress", url: "https://instagram.com/briellejuicipress", active: false },
      { id: "social-facebook", platform: "facebook", handle: "Brielle Juici Press", url: "https://facebook.com/", active: false },
    ],
  },
  campaigns: [
    {
      id: "camp-1",
      name: "Fresh Week Starter",
      placement: "homepage_hero",
      status: "draft",
      headline: "Start your week fresh.",
      body: "Highlight cold-pressed packs for weekday wellness orders.",
      ctaLabel: "Shop Products",
      ctaHref: "/products",
      startsAt: "",
      endsAt: "",
      notes: "Sample campaign. Edit or activate when ready.",
    },
  ],
  calendar: [
    { id: "cal-1", title: "Publish weekend box promo", date: "2026-01-05", channel: "website", status: "planned", owner: "Owner", notes: "Sample item. Update with real plans." },
    { id: "cal-2", title: "Instagram freshness story", date: "2026-01-06", channel: "instagram", status: "planned", owner: "Owner", notes: "Sample item." },
  ],
  orders: [
    { id: "ord-sample-1", createdAt: now, customerName: "Sample Customer", phone: "0590000000", channel: "whatsapp", items: "THE ROYAL BOX x1", totalGhs: 200, status: "new", fulfilment: "delivery", notes: "Sample record. Replace with real enquiries." },
  ],
  inventory: [
    { id: "inv-1", name: "Pineapple", category: "ingredient", stockLevel: 20, unit: "pcs", reorderPoint: 8, status: "in_stock", notes: "" },
    { id: "inv-2", name: "330ml Bottles", category: "packaging", stockLevel: 50, unit: "pcs", reorderPoint: 20, status: "in_stock", notes: "" },
    { id: "inv-3", name: "THE ROYAL BOX", category: "finished_product", stockLevel: 5, unit: "boxes", reorderPoint: 2, status: "in_stock", notes: "" },
  ],
  templates: [
    { id: "tpl-1", name: "WhatsApp Order Confirmation", type: "whatsapp_reply", content: "Hello {name}, thank you for your order with BRIELLE JUICI PRESS. Your order ({items}) has been received. We will confirm delivery shortly.", updatedAt: now },
    { id: "tpl-2", name: "Homepage Promo Banner", type: "promo_banner", content: "Freshly pressed. Delivered cold. Order your juice box today.", updatedAt: now },
  ],
  notifications: [
    { id: "nt-1", createdAt: now, title: "Connect publishing storage", body: "Set CONTENT_BLOB_READ_WRITE_TOKEN and BLOB_READ_WRITE_TOKEN in Vercel to enable live publishing and image uploads.", status: "open" },
  ],
  approvals: [
    { id: "apr-1", createdAt: now, title: "Homepage promo banner copy", page: "Home", status: "pending", notes: "Sample approval item. Review before publishing." },
  ],
  analytics: { gaMeasurementId: "", searchConsoleProperty: "https://briellejuicipress.com", monthlyVisitorsNote: "", monthlyOrdersNote: "", topChannelNote: "WhatsApp" },
  fulfilmentTasks: [
    { id: "ful-1", title: "Confirm tomorrow's delivery list", status: "pending", dueDate: "2026-01-02", notes: "Sample task." },
  ],
  activity: [
    { id: "act-1", at: now, area: "System", message: "Admin console initialized with sample operational records.", kind: "system" },
  ],
};




