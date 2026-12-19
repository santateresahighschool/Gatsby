import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/features/legal/legal-page";

export const metadata: Metadata = {
  title: "Student data privacy agreement",
  description: "Gatsby's answers for the provider side of the California Student Data Privacy Agreement (CA-NDPA): the service, the data elements, security, subprocessors and the general offer.",
};

const MAIL = "hello@antiwhisper.com";
const FORM = "https://sdpc.a4l.org/agreements/CA_NDPA_v1_5_with_exhibite.pdf";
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
      title="Student data privacy agreement"
      updated="December 18, 2026"
      intro="Most California districts sign the California Student Data Privacy Agreement from the Student Data Privacy Consortium before staff may use a tool with students. The form itself belongs to the consortium, so it is linked here rather than copied, and below is everything the provider fills in, so a district can complete its copy in minutes and send it to us to sign without changes."
      sections={[
        {
          heading: "The form",
          body: [
            <>
              We sign the standard{" "}
              <a href={FORM} className={link}>
                California NDPA, version 1.5
              </a>{" "}
              as written. A district fills in its own details, adds our answers below, and emails it to {MAIL}. We return it signed within 5 business days.
            </>,
          ],
        },
        {
          heading: "Provider",
          body: [
            <List
              key="p"
              items={[
                "Provider: Antiwhisper, which operates Gatsby at ourgatsby.com.",
                `Notices and the designated representative: ${MAIL}.`,
                "Where data is stored: the United States (Supabase database in AWS us-west-1, Northern California; Vercel functions in San Francisco).",
                "Price: free for schools during the beta, so the agreement carries no fees.",
              ]}
            />,
          ],
        },
        {
          heading: "Exhibit A, description of services",
          body: [
            "Gatsby is a web app for a school's student activities program. Advisors and student officers create events and volunteer shifts, students sign up from their phones, check in and out at the door with a rotating code or a kiosk screen, and staff confirm the hours, which the school can post as a grade in its own Canvas course. Optional text and browser reminders go only to students who turn them on. Admins can photograph a paper sign-in sheet to draft hours, which they confirm before anything is credited.",
          ],
        },
        {
          heading: "Exhibit B, schedule of data",
          body: [
            "Check only these boxes. Everything else on the schedule stays unchecked.",
            <List
              key="b"
              items={[
                "Application technology metadata: IP addresses of kiosk devices and browser descriptions for push reminders, deleted after 30 days, and the network address, browser description and device cookie of each code scan, deleted within a day.",
                "Application use statistics: sign-ups, check-in and check-out times and how each check-in was made.",
                "Communications: text reminders sent to opted-in numbers and replies, kept 180 days.",
                "Enrollment: grade level.",
                "Schedule: the activity shifts a student signs up for (not the class schedule).",
                "Student contact information: school email address, and an optional mobile number the student adds and confirms.",
                "Student identifiers: the school email address, the Canvas user ID if the school connects Canvas, and the Google account ID if the student signs in with Google.",
                "Student name: first and last name.",
                "Student in-app performance: volunteer hours credited, and the grade score posted to Canvas from confirmed hours.",
                "Other: notes a student writes when asking staff to review their hours.",
              ]}
            />,
          ],
        },
        {
          heading: "Exhibit E, general offer of privacy terms",
          body: [
            `We sign Exhibit E, offering the same terms to any California district that accepts them. A district that wants them signs Exhibit E and sends it to ${MAIL}.`,
          ],
        },
        {
          heading: "Exhibit F, data security",
          body: [
            "Data is encrypted in transit (TLS) and at rest. Row-level security in the database limits each person to their own school, and each student to their own records. There are no passwords to steal, since sign-in is by Google or a ten-minute emailed code. Changes to staff access are logged, production access is limited to the people who run Gatsby, and abuse checks guard public forms. We have no third-party security certification today, so we answer the framework question with our own controls rather than claim one.",
          ],
        },
        {
          heading: "Exhibit G, California terms and AI",
          body: [
            "Student data is never used to train AI models. The only model that touches student data is the one that reads a photographed paper sheet for Paper In, which is reached through OpenRouter with an instruction on every request to use only providers with zero data retention that never train on it, and we never store the photo.",
          ],
        },
        {
          heading: "Subprocessors",
          body: [
            <List
              key="s"
              items={[
                "Supabase: database and sign-in.",
                "Vercel: hosting.",
                "Resend: sign-in code email.",
                "Textbelt: text reminders to opted-in numbers.",
                "OpenRouter: reading photographed paper sign-in sheets.",
                "Cloudflare Turnstile: bot checks on public forms.",
                "Google: optional sign-in.",
                "The browser's push service (Google, Apple, Mozilla or Microsoft): reminders a student turns on.",
              ]}
            />,
            <>
              Our full commitments are on the{" "}
              <Link href="/student-data" className={link}>
                student data page
              </Link>
              .
            </>,
          ],
        },
      ]}
    />
  );
}
