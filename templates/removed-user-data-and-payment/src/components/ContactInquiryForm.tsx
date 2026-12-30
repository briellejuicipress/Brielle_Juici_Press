"use client";

import { useState } from "react";
import { Check, Copy, Mail, MessageCircle } from "lucide-react";
import { buildWhatsAppUrl, SITE_CONFIG } from "@/data/site";

const SUBJECT_OPTIONS = [
  "Home / Office Juice Delivery",
  "Festive Box Gift Order",
  "Corporate Weekly Subscription",
  "Event Catering / Bulk Orders",
  "General Inquiry",
];

export function ContactInquiryForm() {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState(SUBJECT_OPTIONS[0]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const composeText = () =>
    [
      `Hello BRIELLE JUICI PRESS,`,
      ``,
      `Inquiry Type: ${subject}`,
      `Name: ${name.trim()}`,
      `Phone: ${phone.trim()}`,
      email.trim() ? `Email: ${email.trim()}` : null,
      ``,
      `Message:`,
      message.trim(),
    ]
      .filter(Boolean)
      .join("\n");

  const validate = () => {
    if (!name.trim() || !phone.trim() || !message.trim()) {
      setError("Please fill in your full name, phone number, and message.");
      return false;
    }
    setError("");
    return true;
  };

  const handleWhatsAppSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    window.open(buildWhatsAppUrl(composeText()), "_blank", "noopener,noreferrer");
  };

  const handleEmailClick = () => {
    if (!validate()) return;
    const mailto = `mailto:${SITE_CONFIG.contact.email}?subject=${encodeURIComponent(
      `[BRIELLE Website] ${subject} — ${name.trim()}`
    )}&body=${encodeURIComponent(composeText())}`;
    window.location.href = mailto;
  };

  const handleCopy = async () => {
    if (!validate()) return;
    try {
      await navigator.clipboard.writeText(composeText());
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setError("Unable to copy automatically. Please use WhatsApp or Email.");
    }
  };

  return (
    <form onSubmit={handleWhatsAppSubmit} noValidate className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor="contact-name"
            className="text-xs font-medium text-neutral-300"
          >
            Your Full Name *
          </label>
          <input
            id="contact-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nana Kwame"
            className="min-h-[44px] w-full rounded-xl border border-white/10 bg-white/5 px-3.5 text-sm text-white placeholder-neutral-500 transition-colors focus:border-white/30 focus:bg-white/[0.08] focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="contact-phone"
            className="text-xs font-medium text-neutral-300"
          >
            Phone / WhatsApp *
          </label>
          <input
            id="contact-phone"
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="059 000 0000"
            className="min-h-[44px] w-full rounded-xl border border-white/10 bg-white/5 px-3.5 text-sm text-white placeholder-neutral-500 transition-colors focus:border-white/30 focus:bg-white/[0.08] focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor="contact-email"
            className="text-xs font-medium text-neutral-300"
          >
            Email Address (Optional)
          </label>
          <input
            id="contact-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="min-h-[44px] w-full rounded-xl border border-white/10 bg-white/5 px-3.5 text-sm text-white placeholder-neutral-500 transition-colors focus:border-white/30 focus:bg-white/[0.08] focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="contact-subject"
            className="text-xs font-medium text-neutral-300"
          >
            Inquiry Topic
          </label>
          <select
            id="contact-subject"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0d0d11] px-3.5 text-sm text-white transition-colors focus:border-white/30 focus:outline-none"
          >
            {SUBJECT_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="contact-message"
          className="text-xs font-medium text-neutral-300"
        >
          Your Message or Order Details *
        </label>
        <textarea
          id="contact-message"
          rows={4}
          required
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Share the juice flavours, box package, bottle count, or Accra delivery area..."
          className="w-full rounded-xl border border-white/10 bg-white/5 p-3.5 text-sm text-white placeholder-neutral-500 transition-colors focus:border-white/30 focus:bg-white/[0.08] focus:outline-none"
        />
      </div>

      {error && (
        <p role="alert" className="text-xs font-medium text-red-400">
          {error}
        </p>
      )}

      <div className="flex flex-col gap-3 pt-1 sm:flex-row">
        <button
          type="submit"
          className="shine inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full bg-white px-6 text-xs font-bold text-black shadow-[0_0_20px_rgba(255,255,255,0.28)] transition-all hover:-translate-y-0.5 hover:bg-neutral-200 sm:text-sm"
        >
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
          <span>Send via WhatsApp</span>
        </button>

        <button
          type="button"
          onClick={handleEmailClick}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-white/20 px-5 text-xs font-semibold text-white transition-colors hover:border-white/40 hover:bg-white/5 sm:text-sm"
        >
          <Mail className="h-4 w-4" aria-hidden="true" />
          <span>Open Email Draft</span>
        </button>

        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-4 text-xs font-medium text-neutral-300 transition-colors hover:border-white/25 hover:text-white"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-lime-400" aria-hidden="true" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" aria-hidden="true" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
}
