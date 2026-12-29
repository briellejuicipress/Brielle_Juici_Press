'use client';

import { CampaignStudioWorkspace } from '@/components/admin/experience/CampaignStudioWorkspace';

export default function VisualCampaignsView() {
  return (
    <CampaignStudioWorkspace
      kind="visual_campaign"
      heading="Visual Campaigns"
      subtitle="Direct high-impact seasonal releases, gifting showcases, and hero spotlight visuals with scheduled launches and automatic expiry."
      defaultPlacement="home_hero"
      placementOptions={[
        { value: 'home_hero', label: 'Landing Hero Spotlight' },
        { value: 'home_mid', label: 'Homepage Mid Spotlight' },
        { value: 'menu_banner', label: 'Catalog Top Showcase' },
      ]}
    />
  );
}
