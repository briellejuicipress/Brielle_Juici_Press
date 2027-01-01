import type { Metadata } from "next";
import { PublishingCalendarClient } from "@/components/admin/PublishingCalendarClient";
export const metadata: Metadata = { title: "Publishing Calendar" };
export default function Page() { return <PublishingCalendarClient />; }
