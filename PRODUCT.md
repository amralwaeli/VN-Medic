# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary: local patients and families** in Skudai / Taman Pulai Flora and nearby, mostly on phones. They are looking for the nearest general practice clinic, checking whether it is open now, what it costs, how to get there, and how to reach the clinic (WhatsApp or call) to ask or book.
- **Secondary: companies and panel clients.** HR teams, employers and third-party administrators (TPAs) checking whether VN Medic is on their panel, or enquiring about corporate panel registration, health screening, pre-employment and foreign-worker check-ups.

## Product Purpose

The website for Klinik VN Medic, a general practice clinic run by VN MEDIC SDN. BHD. It acts as a 24/7 digital front desk. It gives instant access to opening hours and live open/closed status, location, services, screening packages, accepted panels, the doctors and contact channels, and routes enquiries to WhatsApp.

Success means local people find the clinic and trust it, message or call it (or send an appointment request), and companies submit partnership enquiries.

## Positioning

Confirmed differentiators (owner-confirmed, 2026-12-14):
- Open every day until 10 PM (9 AM – 10 PM, break 2 – 3 PM).
- Affordable health screening packages: A Basic RM 79, B Standard RM 150, C Premium RM 250.
- Female doctor available by appointment (Dr. Neesshalini Bala Raj).
- In-house ultrasound (USG) and ECG.

Also part of the offer: corporate panel and TPA partnerships, and preventive care alongside acute and chronic care.

## Operating Context

- Patients contact the clinic through WhatsApp or by calling 07-470 2230 (Mon – Sun, 9.00 am – 9.45 pm) and through email at info@vn-medic.com.
- The appointment and partnership forms have no backend. They compose a WhatsApp message or an email, and the clinic confirms by hand.
- Public holiday closures are announced on the clinic's social media.
- Address: No. 57 (Ground Floor), Jalan Flora 1/9, Taman Pulai Flora, 81300 Skudai, Johor. Visitors navigate with Google Maps. Never link to or mention Waze: the owner says it is blocked by the government (owner instruction, 2026-12-14).

## Capabilities and Constraints

- Static site: plain HTML, CSS and JS, with no build step. It must work when hosted anywhere (for example GitHub Pages) and when opened from disk.
- Bilingual: English and Bahasa Melayu, with every visible string in both. Bahasa Melayu is shown first; English is one tap away.
- Pages: Home, About Us, Our Services, Location, Our Panels, Education Hub, Gallery, Our Doctors, Contact Us, plus the Appointment request and Partner With Us forms.
- Panels: in Malaysia, Emas Care Plus (Eximius Medical Administration Solutions), Health Connect – MediExpress, Mednefits, Red Alert, Healthmetrics and PM Care. In Singapore, iXchange and Raffles Medical Group.
- Submitting an appointment request does not guarantee an appointment. A booking is confirmed only when the clinic replies.
- Terminology: "panel" (corporate or insurance coverage), "TPA" (third-party administrator), "health screening package".

## Brand Commitments

- Name: Klinik VN Medic / VN Medic Clinic. Company: VN MEDIC SDN. BHD. 202501054035 (1655441-U).
- Slogan: "Your Health, Our Priority".
- Logo: the "VN" monogram with a red cross plus a navy shield with a caduceus. Source assets are `assets/img/logo.png`, `assets/img/logo-transparent.png` and `assets/img/mark-transparent.png`.
- Copy source: the client brief in `CLAUDE.md`.
- No credit to AI tools anywhere on the site or in the repository.

## Evidence on Hand

- Real clinic photos in `assets/img/gallery/`: entrance, waiting area, registration counter, dispensary counter, medication dispensary, consultation room and treatment room.
- Screening package posters in `assets/img/packages/`.
- Doctor bios for Dr. Vinothan Krishnamoorthy and Dr. Neesshalini Bala Raj (in `CLAUDE.md`).
- **The owner will send these, which are not received yet:** doctor photos, the Google Business rating and reviews, the website domain (likely vn-medic.com, matching the email; not confirmed) and the real Facebook and TikTok page URLs. Until they arrive, do not invent ratings, review counts, testimonials, photos or URLs. Use neutral placeholders such as a "Read our Google reviews" link or social search links.
- Not available, never fabricate: patient numbers, awards, accreditations, or qualifications beyond the bios.

## Product Principles

1. Answer the urgent questions first: is it open now, where is it, how do I contact it, what does it cost.
2. Lead with local patients on mobile. Corporate and panel content follows and stays easy to find.
3. Every claim is real: show prices, hours and services exactly as the clinic states them, and invent nothing.
4. One tap to act: WhatsApp, call and directions are always within reach.
5. Treat both languages equally. Bahasa Melayu is never an afterthought.

## Accessibility & Inclusion

- The audience spans children's parents, seniors and foreign workers. Use plain language, large tap targets and readable type, and assume many visitors are on mid-range phones over mobile data.
- Target WCAG 2.2 AA: keyboard access, visible focus, sufficient contrast and labelled form fields.
