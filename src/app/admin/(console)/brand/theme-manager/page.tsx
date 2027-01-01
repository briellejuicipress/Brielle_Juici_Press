import type { Metadata } from "next";
import { ThemeManagerClient } from "@/components/admin/ThemeManagerClient";
export const metadata: Metadata = { title: "Theme Manager" };
export default function Page() { return <ThemeManagerClient />; }
