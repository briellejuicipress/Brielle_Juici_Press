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

interface PublicReview {
  id: string;
  productName: string | null;
  rating: number;
  title: string | null;
  content: string;
  customerName: string;
  verified: boolean;
  createdAt: string;
}

interface ReviewsViewProps {
  initialReviews?: PublicReview[];
  initialAverageRating?: number | null;
  initialReviewCount?: number;
}

export default function ReviewsView({
  initialReviews,
  initialAverageRating,
  initialReviewCount,
}: ReviewsViewProps) {
  const [reviews, setReviews] = React.useState<PublicReview[]>(initialReviews ?? []);
  const [loading, setLoading] = React.useState(initialReviews === undefined);
  const [averageRating, setAverageRating] = React.useState<number | null>(initialAverageRating ?? null);
  const [reviewCount, setReviewCount] = React.useState(initialReviewCount ?? 0);

  React.useEffect(() => {
    const controller = new AbortController();
    fetch('/api/reviews', { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data || controller.signal.aborted) return;
        setReviews(Array.isArray(data.reviews) ? data.reviews : []);
        setAverageRating(typeof data.averageRating === 'number' ? data.averageRating : null);
        setReviewCount(typeof data.count === 'number' ? data.count : 0);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  return (
    <div className="min-h-screen bg-[#050508] text-white selection:bg-white selection:text-black">
      <Navbar />

      <main className="mx-auto max-w-7xl space-y-12 px-4 py-12 pb-[calc(6.5rem+env(safe-area-inset-bottom))] sm:px-6 lg:px-8 md:pb-12">
        <Reveal className="mx-auto max-w-2xl space-y-4 text-center">
          <span className="text-xs font-bold uppercase tracking-[0.25em] text-white">
            Verified Stories &amp; Ratings
          </span>
          <BlurText
            text="What Juice Lovers Say"
            as="h1"
            className="text-4xl font-extrabold text-white"
          />
          <p className="text-sm text-neutral-400">
            Real feedback shared by verified BRIELLE Juici Press customers across Ghana.
          </p>
          {averageRating !== null && reviewCount > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              <div className="flex text-white">
                {[...Array(Math.round(averageRating))].map((_, index) => (
                  <Star
                    key={index}
                    className="h-5 w-5 animate-badge-pop fill-current"
                    style={{ animationDelay: `${index * 90}ms` }}
                  />
                ))}
              </div>
              <span className="text-base font-bold text-white">{averageRating.toFixed(1)} / 5.0 Rating</span>
              <span className="text-xs text-neutral-400">({reviewCount} verified {reviewCount === 1 ? 'review' : 'reviews'})</span>
            </div>
          )}
        </Reveal>

        {loading ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((idx) => (
              <div key={idx} className="h-48 animate-pulse rounded-2xl border border-white/8 bg-[#0b0b0b] p-6" />
            ))}
          </div>
        ) : reviews.length === 0 ? (
          <div className="mx-auto max-w-lg rounded-2xl border border-white/10 bg-[#0b0b0b] p-8 text-center space-y-3">
            <p className="text-base font-semibold text-white">No published customer reviews yet</p>
            <p className="text-xs text-neutral-400">
              Verified customer reviews appear here once published from completed orders.
            </p>
          </div>
        ) : (
          <GsapStagger className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {reviews.map((review) => (
              <article
                key={review.id}
                data-gsap-item
                className="h-full"
              >
                <SpotlightCard className="group relative flex h-full flex-col justify-between space-y-4 overflow-hidden rounded-2xl border border-white/8 bg-[#0b0b0b] p-6 transition-all duration-500 hover:-translate-y-1.5 hover:border-white/30 hover:shadow-[0_24px_48px_-28px_rgba(0,0,0,0.95)]">
                  <div className="flex h-full flex-col justify-between space-y-4">
                    <Quote className="pointer-events-none absolute -right-2 -top-2 h-16 w-16 text-white/[0.03] transition-all duration-500 group-hover:scale-110 group-hover:text-white/[0.08]" />

                    <div className="relative space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex text-white">
                          {[...Array(Math.max(1, Math.min(5, Math.round(review.rating))))].map((_, starIndex) => (
                            <Star key={starIndex} className="h-4 w-4 fill-current" />
                          ))}
                        </div>
                        <span className="text-[11px] text-neutral-500">
                          {new Date(review.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      {review.title && (
                        <p className="text-xs font-semibold text-white">{review.title}</p>
                      )}
                      <p className="text-xs italic leading-relaxed text-neutral-300">
                        &ldquo;{review.content}&rdquo;
                      </p>
                    </div>

                    <div className="relative flex flex-wrap items-center justify-between gap-2 border-t border-white/5 pt-3">
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 text-xs font-bold text-white">
                          <span className="truncate">{review.customerName}</span>
                          {review.verified && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-white" />}
                        </p>
                      </div>
                      {review.productName && (
                        <span className="shrink-0 rounded bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-white transition-colors duration-300 group-hover:bg-white/10">
                          {review.productName}
                        </span>
                      )}
                    </div>
                  </div>
                </SpotlightCard>
              </article>
            ))}
          </GsapStagger>
        )}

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
