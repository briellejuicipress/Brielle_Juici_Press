'use client';

import * as React from 'react';
import { AdminPageShell } from '@/components/layout/AdminPageShell';
import {
  Settings, ShieldCheck, Truck, Save, Building } from 'lucide-react';

export default function AdminSettingsPage() {
  const [activeTab, setActiveTab] = React.useState('General');
  const [saved, setSaved] = React.useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <AdminPageShell placeholder="Search settings, keys, delivery zones...">
        <main className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-hide">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center text-white">
                <Settings className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">System Settings</h1>
                <p className="text-xs text-neutral-400">
                  Configure brand info, Paystack payment gateways, Accra delivery fees, and order notifications.
                </p>
              </div>
            </div>

            <button
              onClick={handleSave}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-black text-xs font-bold hover:bg-white shadow-[0_0_15px_rgba(255, 255, 255,0.3)] transition-all active:scale-95"
            >
              <Save className="w-4 h-4" />
              <span>{saved ? 'Saved!' : 'Save All Changes'}</span>
            </button>
          </div>

          {/* Setting Tabs */}
          <div className="flex items-center gap-2 border-b border-white/8 pb-3 text-xs">
            {['General', 'Payment & Gateway', 'Delivery Zones', 'Notifications', 'Staff Accounts'].map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${
                  activeTab === tab
                    ? 'bg-white text-black shadow-sm'
                    : 'text-neutral-400 hover:text-white bg-white/5'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {/* Form Content */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 space-y-6">
              {/* Business Info Card */}
              <div className="animate-rise rounded-2xl bg-[#0b0b0b] border border-white/8 p-6 space-y-4">
                <h3 className="font-bold text-white text-sm flex items-center gap-2">
                  <Building className="w-4 h-4 text-white" />
                  <span>Business & Brand Profile</span>
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="space-y-1">
                    <label className="text-neutral-400 font-medium">Brand Legal Name</label>
                    <input
                      type="text"
                      defaultValue="BRIELLE Juici Press Ltd"
                      className="w-full h-9 px-3 rounded-lg bg-white/5 border border-white/10 text-white focus:outline-none focus:border-white/20"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-neutral-400 font-medium">Tagline / Mission</label>
                    <input
                      type="text"
                      defaultValue="PURE. FRESH. POWERFUL."
                      className="w-full h-9 px-3 rounded-lg bg-white/5 border border-white/10 text-white focus:outline-none focus:border-white/20"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-neutral-400 font-medium">Support Email</label>
                    <input
                      type="email"
                      defaultValue="info@briellejuici.com"
                      className="w-full h-9 px-3 rounded-lg bg-white/5 border border-white/10 text-white focus:outline-none focus:border-white/20"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-neutral-400 font-medium">Customer Hotline (Ghana)</label>
                    <input
                      type="text"
                      defaultValue="+233 24 567 8901"
                      className="w-full h-9 px-3 rounded-lg bg-white/5 border border-white/10 text-white focus:outline-none focus:border-white/20"
                    />
                  </div>
                </div>
              </div>

              {/* Delivery Settings Card */}
              <div className="animate-rise rounded-2xl bg-[#0b0b0b] border border-white/8 p-6 space-y-4">
                <h3 className="font-bold text-white text-sm flex items-center gap-2">
                  <Truck className="w-4 h-4 text-white" />
                  <span>Delivery Logistics & Fees</span>
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="space-y-1">
                    <label className="text-neutral-400 font-medium">Standard Accra Delivery Fee (GH₵)</label>
                    <input
                      type="number"
                      defaultValue="10.00"
                      className="w-full h-9 px-3 rounded-lg bg-white/5 border border-white/10 text-white focus:outline-none focus:border-white/20"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-neutral-400 font-medium">Free Delivery Threshold (GH₵)</label>
                    <input
                      type="number"
                      defaultValue="150.00"
                      className="w-full h-9 px-3 rounded-lg bg-white/5 border border-white/10 text-white focus:outline-none focus:border-white/20"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Right Side Integrations Summary */}
            <div className="lg:col-span-4 space-y-6">
              <div className="animate-rise rounded-2xl bg-[#0b0b0b] border border-white/8 p-6 space-y-4">
                <h3 className="font-bold text-white text-sm flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-white" />
                  <span>Connected Gateways</span>
                </h3>

                <div className="p-3 rounded-xl bg-white/5 border border-white/5 space-y-1.5 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-white">Paystack Live</span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-white/20 text-white">
                      Connected
                    </span>
                  </div>
                  <p className="text-[11px] text-neutral-400">Public Key: pk_live_••••••••••••</p>
                </div>

                <div className="p-3 rounded-xl bg-white/5 border border-white/5 space-y-1.5 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-white">Hubtel SMS Gateway</span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-white/20 text-white">
                      Active
                    </span>
                  </div>
                  <p className="text-[11px] text-neutral-400">SMS Sender ID: BRIELLE</p>
                </div>
              </div>
            </div>
          </div>
        </main>
    </AdminPageShell>
  );
}
