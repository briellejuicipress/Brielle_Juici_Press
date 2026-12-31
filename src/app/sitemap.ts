import type { MetadataRoute } from "next";
import { SITE_URL } from "@/data/site";
import { getSiteContent } from "@/lib/content-store";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const content = await getSiteContent();
  const absolute = (path: string) =>
    path.startsWith("http") ? path : `${SITE_URL}${path}`;
  const lastModified = new Date(content.updatedAt);

  return [
    {
      url: `${SITE_URL}/`,
      lastModified,
      changeFrequency: "weekly",
      priority: 1,
      images: [absolute(content.images.hero)],
    },
    {
      url: `${SITE_URL}/products`,
      lastModified,
      changeFrequency: "weekly",
      priority: 0.9,
      images: [
        absolute(content.images.royalBox),
        absolute(content.images.goldenBox),
        absolute(content.images.festiveBox),
      ],
    },
    {
      url: `${SITE_URL}/about`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${SITE_URL}/delivery`,
      lastModified,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${SITE_URL}/contact`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.8,
    },
  ];
}
