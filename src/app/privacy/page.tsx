import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/features/legal/legal-page";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "What Gatsby, the Santa Teresa High School ASB volunteer hours app, collects, why, who processes it, and how long it is kept.",
};

const List = ({ items }: { items: string[] }) => (
  <ul className="flex list-disc flex-col gap-1 pl-5">
    {items.map((i) => (
      <li key={i}>{i}</li>
    ))}
  </ul>
);

export default function Page() {
  return (
    <LegalPage
      title="Privacy policy"
      effective="December 18, 2026"
      intro="Gatsby is the volunteer shift and hours app of the Associated Student Body (ASB) at Santa Teresa High School. This page says what it collects, why, who handles it for us, and how to have it removed."
      sections={[
        {
          heading: "Who runs Gatsby",
          body: [
            "Gatsby is operated by the ASB of Santa Teresa High School, part of the East Side Union High School District (ESUHSD) in San Jose, California. The ASB Activities Director manages it. For any question about this policy, or to ask us to delete your data, email privacy@ourgatsby.com. We answer within 30 days. You can also reach the ASB activities office at Santa Teresa High School, 6150 Snell Avenue, San Jose, CA 95123, in person or through the school's main office.",
          ],
        },
        {
          heading: "What we collect",
          body: [
            <List
              key="a"
              items={[
                "Your name and school email address, taken from your Google account when you sign in with Google, or from the school roster.",
                "For students, your grade level from the roster.",
                "A mobile phone number, only if you choose to add one so Gatsby can text you shift reminders. Adding it is optional and you can remove it at any time.",
                "Your shift signups, waitlist spots and cancellations, the times you check in and check out, the hours credited to you, and any hours you ask the ASB to review.",
                "For staff, the stipend hours the ASB records for school events you supervise.",
                "If you turn on notifications in your browser, the notification address that browser gives us.",
                "A short-lived record of sign-in attempts (the address you typed, a scrambled form of the network address, and the time), kept for no more than a day to stop abuse.",
              ]}
            />,
            "Gatsby has no advertising and no analytics or tracking tools. It sets only the cookies it needs to keep you signed in.",
          ],
        },
        {
          heading: "Google user data",
          body: [
            "When you choose Continue with Google, Gatsby asks Google for only the basic OpenID Connect scopes, which return your email address, your name and your profile picture. Gatsby does not request access to your Gmail, Drive, Calendar, contacts or any other Google data.",
            "Gatsby never reads, shows or copies your profile picture. Google includes its address in the sign-in reply, and Supabase, our sign-in provider, keeps that reply in your account record, so the address is stored there and nowhere else. It is deleted with your account.",
            "We use the rest of that information for two things only, which are signing you in and matching you to the school roster so you land on the right screen. It is not sold, not used or transferred for advertising, not used to build advertising profiles, and not shared with anyone except the service providers listed below that run Gatsby for us. People at the school read it only to run the roster and hours, to help you with a problem, to keep Gatsby secure, or when the law requires.",
            "Your Google account data is deleted when you ask, and when you leave the school or the roster. Email privacy@ourgatsby.com to ask.",
            "Gatsby's use and transfer to any other app of information received from Google APIs will adhere to the Google API Services User Data Policy, including the Limited Use requirements.",
          ],
        },
        {
          heading: "How we use information",
          body: [
            "We use your information to let you sign up for shifts, check you in and out, count your hours, send the reminders you asked for, show the ASB which hours are confirmed, and, for students, post the confirmed hours to the ASB grade in the school's Canvas course. For staff, we use it to total stipend hours. We do not use it for anything else, and we do not sell it.",
          ],
        },
        {
          heading: "Who else handles it",
          body: [
            "These providers process information on Gatsby's behalf and only to provide their service.",
            <List
              key="p"
              items={[
                "Supabase hosts the database and the sign-in system, which hold everything listed above.",
                "Vercel hosts the website and app.",
                "Resend emails your six-digit sign-in code to your email address.",
                "Textbelt sends text reminders to the phone numbers people have added.",
                "Canvas, the district's learning management system, receives a student's confirmed hours so they can be posted to the ASB grade in the school's own course.",
                "Google provides the sign-in with Google option.",
              ]}
            />,
            "Beyond these, we share information only when the law requires it.",
          ],
        },
        {
          heading: "Students, parents and FERPA",
          body: [
            "Most Gatsby users are students under 18. The ASB uses Gatsby as part of the school's activities program, acting as a school official with a legitimate educational interest under the Family Educational Rights and Privacy Act (FERPA), and the information stays under the school's direction. Student information is not used for advertising, is not used to build profiles beyond the school's own purposes, and is never sold, in line with California's Student Online Personal Information Protection Act. A parent or guardian may ask the activities office to review a student's information, correct it, turn off texts or delete it.",
          ],
        },
        {
          heading: "How long we keep it",
          body: [
            "Hours and signups are kept while a student is enrolled or a staff member works at the school, because the hours count toward grades and stipends. Records are removed at the end of enrollment or employment. You can email privacy@ourgatsby.com to have your information removed sooner, and it will be deleted unless the school must keep a record, such as a grade that has already been posted.",
          ],
        },
        {
          heading: "Security",
          body: [
            "Gatsby is served over HTTPS. Gatsby stores no passwords; you sign in with Google or with an emailed code that expires after ten minutes. Access inside the database is limited by role, so a student sees their own signups and hours and school staff see only what the ASB gives them.",
          ],
        },
        {
          heading: "Changes and contact",
          body: [
            <>
              If this policy changes, the new version will be posted here with a new effective date. Questions go to privacy@ourgatsby.com or the ASB activities office at Santa Teresa High School, 6150 Snell Avenue, San Jose, CA 95123. The rules for using Gatsby are in the{" "}
              <Link href="/terms" className="font-medium text-ink underline decoration-line underline-offset-4">
                terms
              </Link>
              .
            </>,
          ],
        },
      ]}
    />
  );
}
