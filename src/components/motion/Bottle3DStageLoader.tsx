'use client';

import dynamic from 'next/dynamic';

export const Bottle3DStageLoader = dynamic(
  () => import('@/components/motion/Bottle3DStage'),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[340px] items-center justify-center rounded-2xl border border-white/10 bg-[#071009] text-xs text-neutral-400">
        Loading interactive 3D showcase...
      </div>
    ),
  }
);
