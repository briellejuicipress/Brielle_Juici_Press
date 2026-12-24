'use client';

import * as React from 'react';
import Link from 'next/link';
import { Navbar } from '@/components/marketing/Navbar';
import { Leaf, Recycle, Users, Droplet, ArrowRight } from 'lucide-react';
import { Reveal } from '@/components/motion/Reveal';
import { BlurText } from '@/components/motion/BlurText';
import { ShinyText } from '@/components/motion/ShinyText';
import { BorderBeam } from '@/components/motion/BorderBeam';
import { SpotlightCard } from '@/components/motion/SpotlightCard';
import { CountUp } from '@/components/motion/CountUp';
import { Magnetic } from '@/components/motion/Magnetic';
import { GsapStagger } from '@/components/motion/GsapStagger';

export default function AboutView() {
  const values = [
    {
      icon: Leaf,
      title: '100% Farm Fresh',
      description:
        'Hand-picked pineapples, watermelons, and greens harvested directly from local Ghanaian farms.',
    },
    {
      icon: Droplet,
      title: 'Cold-Pressed Extraction',
      description:
        'Hydraulic pressing extracts nutrient-dense juice without heat friction or enzyme degradation.',
    },
    {
      icon: Users,
      title: 'Community & Wellness',
      description:
        'Empowering healthier lifestyles across Accra with honest, pure nutritional power.',
    },
    {
      icon: Recycle,
      title: 'Eco-Conscious Packaging',
      description:
        'Recyclable PET and glass bottles with a closed-loop bottle return incentive program.',
    },
  ];

  const stats = [
    { label: 'Bottles Cold-Pressed', value: 250000, suffix: '+' },
    { label: 'Happy Customers', value: 12500, suffix: '+' },
    { label: 'Local Farm Partners', value: 38, suffix: ' Farms' },
    { label: 'Enzyme Retention', value: 100, suffix: '%' },
  ];

  return (
    <div className="min-h-screen bg-[#050508] text-white selection:bg-white selection:text-black">
      <Navbar />

      <main className="mx-auto max-w-7xl space-y-16 px-4 py-12 pb-[calc(6.5rem+env(safe-area-inset-bottom))] sm:px-6 lg:px-8 md:pb-12">
        {/* Hero */}
        <Reveal className="mx-auto max-w-3xl space-y-4 text-center">
          <span className="text-xs font-bold uppercase tracking-[0.25em] text-white">
            Our Story &amp; Mission
          </span>
          <h1 className="text-4xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl">
            Pure Fruit. Zero Compromise. <br />
            <ShinyText>Bottled in Ghana.</ShinyText>
          </h1>
          <p className="text-base leading-relaxed text-neutral-400 sm:text-lg">
            Founded in Accra, BRIELLE JUICI PRESS was born from a singular obsession: to provide
            authentic 100% cold-pressed fruit juices without adding a single grain of sugar or drop
            of water.
          </p>
        </Reveal>

        {/* Stats */}
        <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {stats.map((stat, index) => (
            <Reveal
              key={stat.label}
              delay={index * 80}
              className="group rounded-2xl border border-white/8 bg-[#0b0b0b] p-4 sm:p-6 text-center transition-all duration-500 hover:-translate-y-1 hover:border-white/30 hover:bg-[#111111]"
            >
              <p className="break-words text-2xl sm:text-3xl font-black text-white">
                <CountUp value={stat.value} suffix={stat.suffix} />
              </p>
              <p className="mt-1 text-xs font-semibold text-neutral-400">{stat.label}</p>
            </Reveal>
          ))}
        </div>

        {/* Values */}
        <div className="space-y-8">
          <Reveal className="text-center">
            <BlurText
              text="Our Core Commitments"
              as="h2"
              className="text-2xl font-bold text-white sm:text-3xl"
            />
            <p className="mt-1 text-sm text-neutral-400">
              What goes into every single bottle of BRIELLE
            </p>
          </Reveal>

          <GsapStagger className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
            {values.map((value) => (
              <div
                key={value.title}
                data-gsap-item
                className="h-full"
              >
                <SpotlightCard className="group h-full space-y-3 rounded-2xl border border-white/8 bg-[#0b0b0b] p-6 transition-all duration-500 hover:-translate-y-1.5 hover:border-white/30 hover:shadow-[0_20px_40px_-24px_rgba(0,0,0,0.9)]">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/10 text-white transition-all duration-500 group-hover:bg-white/20 group-hover:shadow-[0_0_20px_rgba(255,255,255,0.3)] group-hover:scale-110">
                    <value.icon className="h-6 w-6" />
                  </div>
                  <h3 className="text-base font-bold text-white">{value.title}</h3>
                  <p className="text-xs leading-relaxed text-neutral-400">{value.description}</p>
                </SpotlightCard>
              </div>
            ))}
          </GsapStagger>
        </div>

        {/* Call to action */}
        <Reveal
          variant="scale"
          className="relative overflow-hidden rounded-3xl border border-white/20 bg-gradient-to-r from-[#0b0b0b] to-[#0c0c0c] p-5 text-center sm:p-12"
        >
          <BorderBeam durationSec={10} />
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-3xl" />
          <div className="relative space-y-4">
            <h2 className="text-2xl font-extrabold text-white sm:text-3xl">
              Taste the Pure Difference
            </h2>
            <p className="mx-auto max-w-xl text-sm text-neutral-300">
              Experience what real, cold-pressed Ghanaian fruit tastes like. Delivered fresh to your
              door in Accra.
            </p>
            <Magnetic strength={7} className="pt-2">
              <Link
                href="/menu"
                className="cta-base cta-touch-always shine group rounded-full bg-white px-6 sm:px-8 py-3.5 text-sm font-bold text-black shadow-[0_0_20px_rgba(255,255,255,0.35)] hover:bg-neutral-200 hover:-translate-y-0.5 hover:shadow-[0_0_30px_rgba(255,255,255,0.55)]"
              >
                <span>Order Your Juice Now</span>
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
              </Link>
            </Magnetic>
          </div>
        </Reveal>
      </main>
    </div>
  );
}
