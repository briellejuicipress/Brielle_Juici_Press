import type { Metadata } from "next";
import { AdsManagerClient } from "@/components/admin/AdsManagerClient";
export const metadata: Metadata = { title: "Advertisement Manager" };
export default function Page() { return <AdsManagerClient />; }
