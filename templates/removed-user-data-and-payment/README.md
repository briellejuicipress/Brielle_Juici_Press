# Removed user-data / payment / admin code (template)

This folder preserves code that was removed from the live BRIELLE JUICI PRESS public website when user accounts, data collection, and payment flows were taken out of scope.

## Contents
- `src/components/ContactInquiryForm.tsx` — Client-side inquiry form that composes WhatsApp/email/copy payloads from user-entered details (name, phone, email, message).
- `src/app/contact/page.tsx` — Contact page variant that renders the inquiry form.
- `src/app/delivery/page.tsx` — Delivery page variant that includes accepted payment methods and a payment/checkout-oriented info block.
- `src/data/site.ts` — Site config variant containing `delivery.paymentMethods`.
- `src/data/products.ts` — Products/FAQ data variant containing the "What payment methods do you accept?" FAQ.
- `next.config.ts` — Next.js config variant containing `/admin` redirects to a separate admin dashboard.

## How to reuse
1. Copy the needed file(s) back into a project's `src/` (or adapt them).
2. Re-wire imports and page sections as needed.
3. If you reintroduce the contact form, review privacy/consent and data-handling requirements for the target project.
4. If you reintroduce payments, integrate a real payment provider/server flow; do not collect or store payment secrets in the client.

These files are templates only and are not imported by the live site.
