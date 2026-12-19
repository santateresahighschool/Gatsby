import type { Metadata } from "next";
import { publicMetadata } from "@/features/home/meta";
import Link from "next/link";
import { LegalPage } from "@/features/legal/legal-page";

export const metadata: Metadata = publicMetadata("/student-data", "Student data", "How Gatsby handles student records for schools and districts: the FERPA school-official role, COPPA school consent, California SOPIPA and AB 1584 commitments, security, breach notice and deletion.");

const MAIL = "hello@ourgatsby.com";
const mail = (subject: string) => `mailto:${MAIL}?subject=${encodeURIComponent(subject)}`;
const link = "font-medium text-ink underline decoration-line underline-offset-4";

const List = ({ items }: { items: React.ReactNode[] }) => (
  <ul className="flex list-disc flex-col gap-1 pl-5">
    {items.map((i, n) => (
      <li key={n}>{i}</li>
    ))}
  </ul>
);

export default function Page() {
  return (
    <LegalPage
      title="Student data"
      updated="December 18, 2026"
      intro="This page is for the school and district staff who approve the tools their students use. It sets out how Gatsby, operated by Antiwhisper, holds student records for a school, in the terms federal and California law use, so a privacy review can be answered from one place."
      sections={[
        {
          heading: "The school owns the records",
          body: [
            "Every student record in Gatsby belongs to the school or district that uses it and stays under its control. Gatsby holds the records only to run Gatsby for that school, uses them for nothing else, and gives them back or deletes them when the school asks. One school's records are never visible to another school.",
          ],
        },
        {
          heading: "FERPA: we act as a school official",
          body: [
            "Under the Family Educational Rights and Privacy Act, a school may share education records with a vendor without parent consent when the vendor is a school official with a legitimate educational interest (34 CFR 99.31(a)(1)(i)(B)). Gatsby meets each condition of that exception.",
            <List
              key="f"
              items={[
                "Gatsby does work the school would otherwise do with its own staff: volunteer sign-ups, check-in and the hours record.",
                "The school directs how its records are used and kept. Its admins decide who is on the roster, edit or remove records, and can ask us to delete them at any time.",
                "We use the records only for the school's purpose, and we pass them on only to the processors listed below, each bound to use them only to provide its service, or when the law requires it (34 CFR 99.33).",
              ]}
            />,
            "Parents and eligible students keep their FERPA rights to review and correct records. The school answers those requests, and we help it within 5 business days of being asked.",
          ],
        },
        {
          heading: "COPPA: the school consents for students under 13",
          body: [
            "Gatsby is built for high schools, so nearly every student is 13 or older. Where a school does use it with a student under 13, the Federal Trade Commission lets the school consent in place of a parent when the information is used only for the school's educational purpose and for no commercial purpose of the vendor. That is the only way we use it. We give the school this page and our privacy policy as the notice of what is collected, so it can tell parents, and a parent can ask the school or us to review or delete a child's information and stop further collection.",
          ],
        },
        {
          heading: "California: SOPIPA and AB 1584",
          body: [
            "The Student Online Personal Information Protection Act (Business and Professions Code 22584) and Education Code 49073.1 set what a California school's vendor may do and what the contract must say. Our commitments, in the order the Education Code lists them:",
            <List
              key="c"
              items={[
                "Student records remain the property of, and under the control of, the school or district.",
                "A student can keep anything they created in Gatsby, such as notes or hours they submitted, by asking for an export, which comes as a spreadsheet.",
                "We use student records only to provide Gatsby to the school, never for any other purpose.",
                "Parents, guardians and eligible students review and correct records through the school, or by writing to us, and we make the correction within 30 days.",
                "We keep records secure and confidential: encrypted in transit and at rest, limited by role inside the database, and reachable only by the few people who run Gatsby.",
                "If records are disclosed without authorization, we tell the school without unreasonable delay and within 72 hours of confirming it, with what happened, which records and what we are doing, so the school can notify affected families.",
                "When a school stops using Gatsby or asks us to, we delete its records from the live database within 30 days and confirm it in writing, and copies left in backups and our providers' logs expire on their own schedule.",
                "We and the school meet FERPA together as described above: the school controls the records and answers family requests, and we act only on its direction.",
                "We never use student information to target advertising, never build a profile of a student except for the school's own purpose, and never sell or rent it.",
              ]}
            />,
          ],
        },
        {
          heading: "What Gatsby holds",
          body: [
            <List
              key="d"
              items={[
                "From the roster: name, school email address, role and grade level.",
                "From use: shift sign-ups, waitlist spots, check-in and check-out times and method, hours credited, and notes or hours a student asks staff to review.",
                "From each code scan, for under a day: the phone's network address, its browser description and a random device identifier, so one phone cannot check in a crowd.",
                "If the school connects Canvas: the student's Canvas user ID and the grade score posted from confirmed hours.",
                "If the student opts in: a mobile number for text reminders, which staff never see, and the browser address used for push reminders.",
                "If the student signs in with Google: the Google account ID and profile picture address that Google returns.",
              ]}
            />,
            "Gatsby collects no Social Security numbers, home addresses, birth dates, precise location, health or disability data, discipline records, assessment results or payment details, and it stores no photos.",
          ],
        },
        {
          heading: "Who processes it",
          body: [
            "The database and the app run in the United States, in Northern California. These processors handle it only to provide their service to Gatsby: Supabase (database and sign-in), Vercel (hosting), Resend (sign-in code email), Textbelt (text reminders, opted-in numbers only), OpenRouter (reads a photographed paper sign-in sheet for an admin, with the photo never stored), Cloudflare Turnstile (bot checks on public forms), Google (optional sign-in), the browser's own push service (for reminders a student turns on), and the school's own Canvas when it connects it. No processor receives student data for advertising or for training AI models.",
          ],
        },
        {
          heading: "Certifications",
          body: [
            "Gatsby does not hold a third-party privacy certification or seal today. Each commitment on this page is our own and is enforceable through the agreement a district signs with us.",
          ],
        },
        {
          heading: "Agreements and requests",
          body: [
            <>
              Our side of the California Student Data Privacy Agreement, with the service description and data elements filled in, is on the{" "}
              <Link href="/student-data/agreement" className={link}>
                agreement page
              </Link>
              . To start an agreement, or to ask for any school&apos;s or student&apos;s records to be exported or deleted, write to us and we answer within 5 business days.
            </>,
            <List
              key="r"
              items={[
                <a key="a" href={mail("Gatsby student data privacy agreement")} className={link}>
                  Ask for a signed agreement
                </a>,
                <a key="e" href={mail("Gatsby data export request")} className={link}>
                  Ask for an export
                </a>,
                <a key="x" href={mail("Gatsby data deletion request")} className={link}>
                  Ask for deletion
                </a>,
              ]}
            />,
          ],
        },
      ]}
    />
  );
}
