import type { Metadata } from "next";
import { TemplateLibraryClient } from "@/components/admin/TemplateLibraryClient";
export const metadata: Metadata = { title: "Template Library" };
export default function Page() { return <TemplateLibraryClient />; }
