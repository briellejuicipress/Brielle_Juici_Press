import type { Metadata } from "next";
import { MotionMediaClient } from "@/components/admin/MotionMediaClient";
export const metadata: Metadata = { title: "Motion & Media" };
export default function Page() { return <MotionMediaClient />; }
