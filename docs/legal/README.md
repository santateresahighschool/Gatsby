# Legal: what Josh does himself

Updated 2026-12-18. The public pages are `/privacy`, `/terms`, `/student-data` and `/student-data/agreement` (ADR 0064). None of this is legal advice; item 3 is where a lawyer checks it.

## The seal question, answered

There is no free badge you can just put on the site today. The one self-signed pledge edtech used to show, the Student Privacy Pledge, was retired on April 25, 2025, and former signers were asked to take its logo down. Every live seal is earned through someone else's review or contract, and showing one you do not hold is deception under Section 5 of the FTC Act, which the FTC has enforced dozens of times (Miniclip in 2020 kept a COPPA safe harbor claim after it lapsed). So the site says plainly that Gatsby holds no certification yet, and that sentence is worth more to a district reviewer than a fake badge.

## Ranked checklist

1. Read and approve the four public pages, because they promise breach notice within 72 hours, deletion within 30 days, a signed agreement back within 5 business days and 30 days of notice before any charge. Free.
2. Decide which legal entity signs agreements (Antiwhisper as what), since a district cannot sign with a brand name; a California LLC is $70 to file and at least $800 a year in franchise tax. https://bizfileonline.sos.ca.gov
3. Have an edtech privacy lawyer review the pages and our answers to the California agreement before the first outside district signs; expect a flat fee of roughly $1,500 to $5,000 (estimate, not a quote).
4. Turn on zero data retention for the OpenRouter account too, so Paper In is covered by the account setting as well as the per-request `zdr: true` and `data_collection: deny` in code. Free. https://openrouter.ai/settings/privacy
5. Sign the California NDPA v1.5 with the pilot district, using `/student-data/agreement` for our answers, then sign Exhibit E so any other California district can adopt it. Signing is free. https://sdpc.a4l.org/agreements/CA_NDPA_v1_5_with_exhibite.pdf
6. Join the Student Data Privacy Consortium as a vendor once a second district asks, which lists the signed agreement in the registry and unlocks the SDPC Vendor Signatory Badge, the cheapest real badge and the one California districts recognize; $1,300 a year (Basic, under $1M revenue). https://privacy.a4l.org/sdpc-vendor-signatory-badge-program/
7. Ask Common Sense for a privacy evaluation, a third-party rating districts read; its Privacy Seal requires no selling, no cross-site tracking and no profiling, which Gatsby already meets. Fee unpublished, email privacy@commonsense.org. https://privacy.commonsense.org/resource/privacy-seal
8. Buy cyber liability insurance before signing an agreement that demands a minimum (many ask for $1M to $2M); small SaaS policies run roughly $500 to $2,000 a year (estimate). Quote from any broker.
9. Have an agent draft the written information security program and data retention policy that the amended COPPA Rule has required since April 22, 2026 for any service with under-13 users. Free. https://www.govinfo.gov/content/pkg/FR-2025-04-22/html/2025-05904.htm
10. Skip paid seals until a district asks for one by name. iKeepSafe (FERPA, COPPA and California Student Privacy badges), kidSAFE (+COPPA), and PRIVO are FTC-approved COPPA safe harbors with quote-only pricing, usually thousands a year, and are built for products aimed at young children; 1EdTech TrustEd Apps certification needs a 1EdTech membership first. https://ikeepsafe.org/certification/ https://www.kidsafeseal.com/aboutourseals.html https://www.privo.com/ https://www.1edtech.org/certification/data-privacy/faq

## Never

Never show the Student Privacy Pledge logo, an SDPC badge before the membership and a signed agreement, or any seal whose review has not finished or has lapsed.

## Where the law comes from

- FERPA school official: 34 CFR 99.31(a)(1)(i)(B) and 99.33. https://studentprivacy.ed.gov/ferpa
- COPPA and schools, FAQ section N (school consent was not written into the 2025 Rule; it still rests on this guidance). https://www.ftc.gov/business-guidance/resources/complying-coppa-frequently-asked-questions
- FTC-approved COPPA safe harbors. https://www.ftc.gov/enforcement/coppa-safe-harbor-program
- SOPIPA, Business and Professions Code 22584. https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?sectionNum=22584.&lawCode=BPC
- AB 1584, Education Code 49073.1. https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=EDC&sectionNum=49073.1.
