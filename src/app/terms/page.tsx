import type { Metadata } from "next";
import { publicMetadata } from "@/features/home/meta";
import Link from "next/link";
import { LegalPage } from "@/features/legal/legal-page";

export const metadata: Metadata = publicMetadata("/terms", "Terms", "The plain rules for using Gatsby, the sign-up, check-in and volunteer hours product.");

export default function Page() {
  return (
    <LegalPage
      title="Terms"
      updated="December 18, 2026"
      intro="Gatsby is run for the schools and organizations that use it. By signing in you agree to these plain rules."
      sections={[
        {
          heading: "Who can use it",
          body: ["Students, volunteers and staff of a school or organization that uses Gatsby, signed in with an email address its admins allow or have put on its roster. The admins of that school or organization can turn an account off at any time."],
        },
        {
          heading: "Use it honestly",
          body: [
            "Sign up only for shifts you plan to attend, and cancel early if plans change so someone on the waitlist can take your place. Check yourself in and out, in person, while you are at the shift. Do not scan for anyone else, share or photograph a check-in code, or try to get around the limits Gatsby sets. Hours that were not earned will be removed, and the school may handle misuse under its own rules.",
          ],
        },
        {
          heading: "Hours",
          body: ["Hours count once your school or organization confirms them, and its admins can correct or remove an entry that is wrong. Grades and stipends are decided by the school or organization, and Gatsby only keeps the record. If an hour looks wrong, ask its admins."],
        },
        {
          heading: "Texts and email",
          body: ["Text reminders are optional and go only to a number you confirm. Reply STOP to any text to end them, and message and data rates may apply. Gatsby emails only the sign-in code you ask for."],
        },
        {
          heading: "For schools and districts",
          body: [
            "The staff member who starts a school on Gatsby confirms that a teacher or administrator there approves its use for people with the school's email addresses, and the school decides who is on its roster. The school owns its students' records. Gatsby holds them only to run Gatsby for the school, under the school's direction, as a school official under FERPA, and the school gives any consent that COPPA asks of it for students under 13. We never sell student information, use it for advertising or build profiles from it, we delete it when the school asks or stops using Gatsby, and we tell the school promptly if it is ever exposed.",
            <>
              The details, and our side of the California student data privacy agreement that a district can countersign, are on the{" "}
              <Link href="/student-data" className="font-medium text-ink underline decoration-line underline-offset-4">
                student data page
              </Link>
              . If a district signs a data privacy agreement with us, that agreement wins wherever it differs from these terms.
            </>,
          ],
        },
        {
          heading: "Price",
          body: ["Students never pay. Schools use Gatsby free while it is in beta, and we will give a school at least 30 days of notice before asking it to pay for anything, so nothing is ever charged without the school agreeing to it first."],
        },
        {
          heading: "Ending",
          body: ["A school can stop using Gatsby whenever it likes and ask us to export or delete its data, and a student or parent can ask the same for their own record. We may suspend a school or account that abuses the service, sends spam or puts other schools at risk, and we will say why."],
        },
        {
          heading: "As is",
          body: ["Gatsby is provided as is. Schedules and hours can contain mistakes, the service can be down, and we or your school or organization may change or stop it. To the extent the law allows, Gatsby and its operator, Antiwhisper, are not responsible for indirect losses from using Gatsby, and nothing here limits any right you have under the law. These terms are governed by California law. If they change, the new version is posted here with a new date."],
        },
        {
          heading: "Privacy and contact",
          body: [
            <>
              What Gatsby collects and how it is handled is in the{" "}
              <Link href="/privacy" className="font-medium text-ink underline decoration-line underline-offset-4">
                privacy policy
              </Link>
              . Questions go to hello@ourgatsby.com.
            </>,
          ],
        },
      ]}
    />
  );
}
