import type { Metadata } from "next";
import { InventoryClient } from "@/components/admin/InventoryClient";
import { FulfilmentClient } from "@/components/admin/FulfilmentClient";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Inventory & Fulfilment" };

export default function Page() {
  return (
    <div className="space-y-8">
      <FulfilmentClient />
      <div id="inventory" className="space-y-3">
        <div>
          <h2 className="text-lg font-semibold text-white">Inventory records</h2>
          <p className="mt-1 text-sm text-neutral-400">Manage stock levels for ingredients, packaging, and finished products.</p>
        </div>
        <InventoryClient />
      </div>
    </div>
  );
}
