import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/features/legal/legal-page";

export const metadata: Metadata = {
  title: "Terms",
  description: "The plain rules for using Gatsby, the Santa Teresa High School ASB volunteer hours app.",
};

export default function Page() {
  return (
    <LegalPage
      title="Terms"
      effective="December 18, 2026"
      intro="Gatsby is run by the Santa Teresa High School ASB for its students and staff. By signing in you agree to these plain rules."
      sections={[
        {
          heading: "Who can use it",
          body: ["Santa Teresa High School students and staff, signed in with a school email address or an address the ASB has put on its roster. The ASB can turn an account off at any time."],
        },
        {
          heading: "Use it honestly",
          body: [
            "Sign up only for shifts you plan to attend, and cancel early if plans change so someone on the waitlist can take your place. Check yourself in and out, in person, while you are at the shift. Do not scan for anyone else, share or photograph a check-in code, or try to get around the limits Gatsby sets. Hours that were not earned will be removed, and the school may handle misuse under its own rules.",
          ],
        },
        {
          heading: "Hours",
          body: ["Hours count once the ASB confirms them, and the ASB can correct or remove an entry that is wrong. Grades and stipends are decided by the school, and Gatsby only keeps the record. If an hour looks wrong, ask the activities office."],
        },
        {
          heading: "Texts and email",
          body: ["Text reminders are optional and go only to a number you confirm. Reply STOP to any text to end them, and message and data rates may apply. Gatsby emails only the sign-in code you ask for."],
        },
        {
          heading: "As is",
          body: ["Gatsby is a school tool provided as is. Schedules and hours can contain mistakes, the service can be down, and the ASB may change or stop it. Nothing here limits any right you have under the law."],
        },
        {
          heading: "Privacy and contact",
          body: [
            <>
              What Gatsby collects and how it is handled is in the{" "}
              <Link href="/privacy" className="font-medium text-ink underline decoration-line underline-offset-4">
                privacy policy
              </Link>
              . Questions go to the ASB activities office at Santa Teresa High School, 6150 Snell Avenue, San Jose, CA 95123.
            </>,
          ],
        },
      ]}
    />
  );
}
