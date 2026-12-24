'use client';

import * as React from 'react';
import { Navbar } from '@/components/marketing/Navbar';
import { MapPin, Phone, Clock, Send, MessageSquare, Check, AlertCircle } from 'lucide-react';
import { Reveal } from '@/components/motion/Reveal';
import { SpotlightCard } from '@/components/motion/SpotlightCard';
import { Button } from '@/components/ui/button';

import type { BrielleFaqItem } from '@/lib/seo/site-config';

const SUPPORT_EMAIL = 'orders@briellejuicipress.com';
const SUPPORT_WHATSAPP = '233593953835';

interface ContactViewProps {
  faqs?: BrielleFaqItem[];
}

export default function ContactView({ faqs = [] }: ContactViewProps) {
  const [fullName, setFullName] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [subject, setSubject] = React.useState('Home / Office Juice Delivery');
  const [message, setMessage] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [prepared, setPrepared] = React.useState<{ mailtoHref: string; whatsappHref: string } | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanName = fullName.trim();
    const cleanPhone = phone.trim();
    const cleanEmail = email.trim();
    const cleanMessage = message.trim();

    if (!cleanName || !cleanPhone || !cleanEmail || !cleanMessage) {
      setError('Please complete all required fields before sending your inquiry.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    const bodyText = `Name: ${cleanName}\nPhone: ${cleanPhone}\nEmail: ${cleanEmail}\n\n${cleanMessage}`;
    const mailtoHref = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(`[BRIELLE] ${subject}`)}&body=${encodeURIComponent(bodyText)}`;
    const whatsappHref = `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(
      `*${subject}*\nName: ${cleanName}\nPhone: ${cleanPhone}\nEmail: ${cleanEmail}\n\n${cleanMessage}`
    )}`;

    setPrepared({ mailtoHref, whatsappHref });
    window.location.href = mailtoHref;
  };

  return (
    <div className="min-h-screen bg-[#050508] text-white selection:bg-white selection:text-black">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 pb-[calc(6.75rem+env(safe-area-inset-bottom))] space-y-12 overflow-x-clip md:pb-12">
        <Reveal className="text-center max-w-2xl mx-auto space-y-3">
          <span className="text-white text-xs font-bold tracking-[0.25em] uppercase">
            REACH OUT TO US
          </span>
          <h1 className="text-4xl font-extrabold text-white">Get in Touch</h1>
          <p className="text-neutral-400 text-sm">
            Questions about fresh cold-pressed fruit juice delivery, festive gift boxes, corporate
            subscriptions, or catering across Accra? Reach our Adjei-Kojo pressery daily.
          </p>
        </Reveal>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start overflow-x-clip">
          {/* Info cards */}
          <Reveal variant="left" className="lg:col-span-5 space-y-4">
            <SpotlightCard className="p-6 rounded-2xl bg-[#0b0b0b] border border-white/8 space-y-3 transition-all duration-500 hover:-translate-y-1 hover:border-white/30">
              <div className="w-10 h-10 rounded-xl bg-white/10 text-white flex items-center justify-center">
                <MapPin className="w-5 h-5" />
              </div>
              <h2 className="font-bold text-white text-base">Pressery & Central Kitchen</h2>
              <p className="text-xs text-neutral-400 leading-relaxed">
                Janelle Apartment, Adjei-Kojo, Accra, Ghana
              </p>
            </SpotlightCard>

            <SpotlightCard className="p-6 rounded-2xl bg-[#0b0b0b] border border-white/8 space-y-3 transition-all duration-500 hover:-translate-y-1 hover:border-white/30">
              <div className="w-10 h-10 rounded-xl bg-white/10 text-white flex items-center justify-center">
                <Phone className="w-5 h-5" />
              </div>
              <h2 className="font-bold text-white text-base">Phone & WhatsApp Orders</h2>
              <p className="text-xs text-neutral-400">0593953835 / 0248021918</p>
              <a
                href={`https://wa.me/${SUPPORT_WHATSAPP}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-white font-bold hover:underline"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Chat on WhatsApp</span>
              </a>
            </SpotlightCard>

            <SpotlightCard className="p-6 rounded-2xl bg-[#0b0b0b] border border-white/8 space-y-3 transition-all duration-500 hover:-translate-y-1 hover:border-white/30">
              <div className="w-10 h-10 rounded-xl bg-white/10 text-white flex items-center justify-center">
                <Clock className="w-5 h-5" />
              </div>
              <h2 className="font-bold text-white text-base">Fresh Press & Delivery Hours</h2>
              <p className="text-xs text-neutral-400">Monday - Sunday 8:00am - 8:00pm</p>
            </SpotlightCard>
          </Reveal>

          {/* Form */}
          <Reveal variant="right" delay={120} className="lg:col-span-7 p-5 sm:p-8 rounded-3xl bg-[#0b0b0b] border border-white/8 space-y-5">
            <h2 className="text-xl font-bold text-white">Send Us a Direct Message</h2>
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs text-neutral-400 font-medium">Your Full Name</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      setError(null);
                    }}
                    placeholder="Nana Kwame"
                    className="w-full min-h-[44px] h-11 sm:h-10 px-3 rounded-xl bg-white/5 border border-white/10 text-base sm:text-sm text-white placeholder-neutral-600 transition-all duration-300 focus:outline-none focus:border-white/20 focus:ring-1 focus:ring-white/40 focus:bg-white/[0.07]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs text-neutral-400 font-medium">Phone Number</label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      setError(null);
                    }}
                    placeholder="+233 24 000 0000"
                    className="w-full min-h-[44px] h-11 sm:h-10 px-3 rounded-xl bg-white/5 border border-white/10 text-base sm:text-sm text-white placeholder-neutral-600 transition-all duration-300 focus:outline-none focus:border-white/20 focus:ring-1 focus:ring-white/40 focus:bg-white/[0.07]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-neutral-400 font-medium">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError(null);
                  }}
                  placeholder="nana@example.com"
                  className="w-full min-h-[44px] h-11 sm:h-10 px-3 rounded-xl bg-white/5 border border-white/10 text-base sm:text-sm text-white placeholder-neutral-600 transition-all duration-300 focus:outline-none focus:border-white/20 focus:ring-1 focus:ring-white/40 focus:bg-white/[0.07]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-neutral-400 font-medium">Subject</label>
                <select
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full min-h-[44px] h-11 sm:h-10 px-3 rounded-xl bg-[#0c0c0c] border border-white/10 text-base sm:text-sm text-white transition-all duration-300 focus:outline-none focus:border-white/20 focus:ring-1 focus:ring-white/40"
                >
                  <option>Home / Office Juice Delivery</option>
                  <option>Corporate Weekly Subscription</option>
                  <option>Event Catering / Bulk Orders</option>
                  <option>Feedback or Inquiry</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-neutral-400 font-medium">Your Message</label>
                <textarea
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    setError(null);
                  }}
                  placeholder="Tell us what you'd like to know..."
                  className="w-full p-3 rounded-xl bg-white/5 border border-white/10 text-base sm:text-sm text-white placeholder-neutral-600 transition-all duration-300 focus:outline-none focus:border-white/20 focus:ring-1 focus:ring-white/40 focus:bg-white/[0.07]"
                />
              </div>

              {error && (
                <div className="flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/10 px-3 py-2.5 text-xs text-red-200">
                  <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {prepared && (
                <div className="rounded-xl border border-white/15 bg-white/5 px-3.5 py-3 text-xs text-neutral-200 space-y-2">
                  <p className="flex items-center gap-1.5 font-semibold text-white">
                    <Check className="h-4 w-4" />
                    <span>Message draft opened for your email app</span>
                  </p>
                  <div className="flex flex-wrap gap-3">
                    <a href={prepared.whatsappHref} target="_blank" rel="noreferrer" className="font-bold text-white underline">
                      Send via WhatsApp instead
                    </a>
                    <a href={prepared.mailtoHref} className="text-neutral-300 underline">
                      Re-open email draft
                    </a>
                  </div>
                </div>
              )}

              <Button
                type="submit"
                variant="lime"
                size="lg"
                state={error ? 'error' : prepared ? 'success' : 'idle'}
                showStateIcon={Boolean(error || prepared)}
                className="w-full text-xs"
              >
                {!error && !prepared && <Send className="w-4 h-4" aria-hidden="true" />}
                <span>Send Message</span>
              </Button>
            </form>
          </Reveal>
        </div>

        {faqs.length > 0 && (
          <section
            id="faq"
            aria-labelledby="faq-heading"
            className="mt-16 border-t border-white/10 pt-14"
          >
            <div className="max-w-2xl">
              <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-lime-400">
                Frequently Asked Questions
              </p>
              <h2
                id="faq-heading"
                className="mt-2 font-serif text-3xl font-bold text-white"
              >
                Answers on Ordering, Delivery &amp; Ingredients
              </h2>
            </div>
            <div className="mt-8 grid gap-4 md:grid-cols-2">
              {faqs.map((faq) => (
                <article
                  key={faq.question}
                  className="rounded-2xl border border-white/10 bg-[#0b0b0b] p-6"
                >
                  <h3 className="text-sm font-bold text-white">{faq.question}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-neutral-400">
                    {faq.answer}
                  </p>
                </article>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
