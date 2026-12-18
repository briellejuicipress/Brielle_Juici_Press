'use client';

import * as React from 'react';
import Link from 'next/link';
import { Navbar } from '@/components/marketing/Navbar';
import { Star, CheckCircle2, ArrowRight, Quote } from 'lucide-react';
import { Reveal } from '@/components/motion/Reveal';
import { BlurText } from '@/components/motion/BlurText';
import { SpotlightCard } from '@/components/motion/SpotlightCard';
import { Magnetic } from '@/components/motion/Magnetic';
import { GsapStagger } from '@/components/motion/GsapStagger';

export default function ReviewsPage() {
  const reviews = [
    {
      name: 'Kofi Mensah',
      location: 'Airport Residential, Accra',
      rating: 5,
      juice: 'Green Detox',
      date: '2 days ago',
      comment:
        'Best cold-pressed green juice in Accra hands down. You can actually taste the fresh ginger and lime crispness. My daily morning ritual!',
    },
    {
      name: 'Dr. Akosua Prempeh',
      location: 'Cantonments, Accra',
      rating: 5,
      juice: 'Watermelon Bliss',
      date: '4 days ago',
      comment:
        'As a physician, I check labels obsessively. Zero added sugar, zero water dilution. The mint-infused watermelon is unbelievably refreshing.',
    },
    {
      name: 'Kwame Adjei',
      location: 'East Legon, Accra',
      rating: 5,
      juice: 'Tropical Sunset',
      date: '1 week ago',
      comment:
        'The passion fruit and mango balance is exquisite. Arrived chilled and sealed within 45 minutes of ordering on WhatsApp/web.',
    },
    {
      name: 'Jessica Vanderpuye',
      location: 'Labone, Accra',
      rating: 5,
      juice: 'Pineapple Glow',
      date: '1 week ago',
      comment:
        'Sweet Ghanaian sugar-loaf pineapples with ginger! Gives you a clean natural energy surge without any sugar crashes.',
    },
    {
      name: 'Daniel Ofori',
      location: 'Tema Community 6',
      rating: 5,
      juice: 'Citrus Cleanse',
      date: '2 weeks ago',
      comment:
        'The packaging and cold-chain delivery is first class. Even in Tema, the bottles arrive ice-cold and fresh.',
    },
    {
      name: 'Afia Nyamekye',
      location: 'Dzorwulu, Accra',
      rating: 5,
      juice: 'Beet Balance',
      date: '2 weeks ago',
      comment:
        'I usually hate beetroot juice, but BRIELLE’s apple and berry blend makes it delicious and energizing for workouts.',
    },
  ];

  return (
    <div className="min-h-screen bg-[#050508] text-white selection:bg-white selection:text-black">
      <Navbar />

      <main className="mx-auto max-w-7xl space-y-12 px-4 py-12 pb-[calc(6.5rem+env(safe-area-inset-bottom))] sm:px-6 lg:px-8 md:pb-12">
        <Reveal className="mx-auto max-w-2xl space-y-4 text-center">
          <span className="text-xs font-bold uppercase tracking-[0.25em] text-white">
            Real Stories &amp; Ratings
          </span>
          <BlurText
            text="What Juice Lovers Say"
            as="h1"
            className="text-4xl font-extrabold text-white"
          />
          <p className="text-sm text-neutral-400">
            Over 12,000 satisfied wellness seekers and juice enthusiasts across Ghana.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <div className="flex text-white">
              {[...Array(5)].map((_, index) => (
                <Star
                  key={index}
                  className="h-5 w-5 animate-badge-pop fill-current"
                  style={{ animationDelay: `${index * 90}ms` }}
                />
              ))}
            </div>
            <span className="text-base font-bold text-white">4.9 / 5.0 Rating</span>
            <span className="text-xs text-neutral-400">(680+ verified reviews)</span>
          </div>
        </Reveal>

        <GsapStagger className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {reviews.map((review) => (
            <div
              key={review.name}
              data-gsap-item
              className="h-full"
            >
              <SpotlightCard className="group relative flex h-full flex-col justify-between space-y-4 overflow-hidden rounded-2xl border border-white/8 bg-[#0b0b0b] p-6 transition-all duration-500 hover:-translate-y-1.5 hover:border-white/30 hover:shadow-[0_24px_48px_-28px_rgba(0,0,0,0.95)]">
                <div className="flex h-full flex-col justify-between space-y-4">
              <Quote className="pointer-events-none absolute -right-2 -top-2 h-16 w-16 text-white/[0.03] transition-all duration-500 group-hover:scale-110 group-hover:text-white/[0.08]" />

              <div className="relative space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex text-white">
                    {[...Array(review.rating)].map((_, starIndex) => (
                      <Star key={starIndex} className="h-4 w-4 fill-current" />
                    ))}
                  </div>
                  <span className="text-[11px] text-neutral-500">{review.date}</span>
                </div>
                <p className="text-xs italic leading-relaxed text-neutral-300">
                  &ldquo;{review.comment}&rdquo;
                </p>
              </div>

              <div className="relative flex flex-wrap items-center justify-between gap-2 border-t border-white/5 pt-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-white">
                    <span className="truncate">{review.name}</span>
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-white" />
                  </p>
                  <p className="text-[10px] text-neutral-500">{review.location}</p>
                </div>
                <span className="shrink-0 rounded bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-white transition-colors duration-300 group-hover:bg-white/10">
                  {review.juice}
                </span>
              </div>
                </div>
              </SpotlightCard>
            </div>
          ))}
        </GsapStagger>

        <Reveal className="pt-6 text-center">
          <Magnetic strength={7}>
            <Link
              href="/menu"
              className="cta-base cta-touch-always shine group rounded-full bg-white px-8 py-3.5 text-sm font-bold text-black shadow-[0_0_20px_rgba(255,255,255,0.35)] hover:bg-neutral-200 hover:-translate-y-0.5 hover:shadow-[0_0_30px_rgba(255,255,255,0.55)]"
            >
              <span>Order Your Juice Now</span>
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
            </Link>
          </Magnetic>
        </Reveal>
      </main>
    </div>
  );
}
