import type { Metadata } from "next";
export const metadata: Metadata = { title: "Brand Studio" };
import { BrandStudioClient } from "@/components/admin/BrandStudioClient";
export default function Page() { return <BrandStudioClient />; }
