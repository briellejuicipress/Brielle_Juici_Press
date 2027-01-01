import type { Metadata } from "next";
import { SocialMediaClient } from "@/components/admin/SocialMediaClient";
export const metadata: Metadata = { title: "Social Media Manager" };
export default function Page() { return <SocialMediaClient />; }
