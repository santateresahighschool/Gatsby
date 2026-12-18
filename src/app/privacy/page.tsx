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
      intro="Gatsby is the volunteer shift and hours app of the Associated Student Body (ASB) at Santa Teresa High School. This page says exactly what it collects, including the Google account data it receives when you sign in with Google, why, who handles it for us, how long it is kept, and how to have it removed."
      sections={[
        {
          heading: "Who we are",
          body: [
            "Gatsby, at ourgatsby.com, is operated by the ASB of Santa Teresa High School, part of the East Side Union High School District (ESUHSD) in San Jose, California. The ASB Activities Director manages it for the school's students and staff. For any question about this policy, or to ask us to access, correct or delete your data, email phamma@esuhsd.org. We answer within 30 days. You can also reach the ASB activities office at Santa Teresa High School, 6150 Snell Avenue, San Jose, CA 95123, in person or through the school's main office.",
          ],
        },
        {
          heading: "Google user data we access",
          body: [
            "Gatsby offers Continue with Google as one way to sign in. When you use it, Gatsby asks Google for three standard sign-in scopes and nothing else: openid, email and profile. In return Google gives Gatsby your name, your email address, your profile picture address and your Google account ID, the permanent number Google uses to identify your account.",
            "Gatsby does not request access to your Gmail, Drive, Calendar, Contacts, YouTube or any other Google service, and it never sees your Google password. Sign-in with Google is optional, because you can sign in with a six-digit code sent to your school email instead.",
          ],
        },
        {
          heading: "How we use Google user data",
          body: [
            <List
              key="g"
              items={[
                "Your email address is used to sign you in and to match you to the school roster, so that you land on the right screen as a student or as staff.",
                "Your name is shown to you and to the ASB staff who run shifts and hours, and it is saved on your Gatsby record if your email is not already on the roster.",
                "Your Google account ID is used by our sign-in provider, Supabase, to recognize your account the next time you sign in.",
                "Your profile picture address arrives in Google's sign-in reply and is kept in your account record by Supabase. Gatsby does not display, download or use the picture for anything.",
              ]}
            />,
            "Gatsby uses Google user data for these purposes and no others. It is not used for advertising, marketing, profiling or analytics, and it is never sold or rented.",
          ],
        },
        {
          heading: "Google API Services User Data Policy",
          body: [
            <>
              Gatsby&apos;s use and transfer to any other app of information received from Google APIs will adhere to the{" "}
              <a href="https://developers.google.com/terms/api-services-user-data-policy" className="font-medium text-ink underline decoration-line underline-offset-4">
                Google API Services User Data Policy
              </a>
              , including the Limited Use requirements.
            </>,
            "In keeping with those requirements, Gatsby uses information received from Google only to provide and improve the sign-in and roster features you see in the app. It does not transfer that information to others except to the service providers named below that host and run Gatsby, as needed to provide those features, to comply with the law, or as part of a transfer of the app to the school or district. It does not use it for serving ads, including retargeting or interest-based ads. It does not allow people to read it, except with your consent, to help you with a problem you raised, to keep Gatsby secure, to follow the law, or where it is aggregated and used for internal operations of the school. It does not use Google user data to develop, improve or train generalized artificial intelligence or machine learning models, and it does not feed it to any such model.",
          ],
        },
        {
          heading: "Everything else we collect",
          body: [
            <List
              key="a"
              items={[
                "Roster details: your name, school email address and role, and for students your grade level, loaded by the ASB from the school roster. This is also how an email sign-in code is matched to you.",
                "Shift activity: the shifts you sign up for, waitlist spots and cancellations, the times you check in and check out and the way you were checked in (the door code, a poster code, the kiosk or an ASB teacher), the hours credited to you, and any notes or hours you ask the ASB to review.",
                "Check-in and the kiosk: the kiosk is a school screen at the door that shows a rotating code. We record who checked in with it and when. Gatsby does not record the IP address or location of the kiosk or of your phone for check-in.",
                "A mobile phone number, only if you choose to add one and confirm it with a code, so Gatsby can text you shift reminders and check-out prompts. We keep the number, the time and source of your opt-in or opt-out, the text messages we send, and any reply you send, such as STOP. Teachers see only whether you opted in, never the number.",
                "If you turn on notifications in your browser, the notification address and keys that your browser gives us, and the browser's description of itself, so Gatsby can send you a push reminder.",
                "Canvas data: for students, the ID of your Canvas account and how it was matched to you, and the ASB grade score computed from your confirmed hours.",
                "For staff, the stipend hours the ASB records for school events you supervise, and a record of the access the Activities Director grants to ASB staff and officers.",
                "Sign-in attempts: the email address typed, a one-way scrambled form of the network address and the time, kept for no more than a day to stop abuse. The scrambled value cannot be turned back into an address.",
                "Records from the school's earlier SignUpGenius sign-up sheets, including names, emails, signups and hours, which the ASB imported so past hours are not lost.",
              ]}
            />,
            "Gatsby does not collect Social Security numbers, home addresses, precise location, photos, health data or payment details, and students are never asked to post anything publicly.",
          ],
        },
        {
          heading: "How we use it",
          body: [
            "We use this information to let you sign up for shifts, check you in and out, count your hours, send the reminders you asked for, show the ASB which hours are confirmed, and, for students, post the confirmed hours as the ASB grade in the school's Canvas course. For staff we use it to total stipend hours. We also use it to keep Gatsby secure and to fix problems. We do not use it for advertising, we do not build profiles of anyone, and we do not sell it.",
          ],
        },
        {
          heading: "Who we share it with",
          body: [
            "We do not sell personal information and we do not share it for advertising. These providers process information on Gatsby's behalf and only to provide their service.",
            <List
              key="p"
              items={[
                "Supabase hosts the database and the sign-in system, which hold everything listed above.",
                "Vercel hosts the website and app, and handles the web requests you make to it. Like Supabase, it keeps standard server logs, which include network addresses.",
                "Resend emails your six-digit sign-in code to your email address.",
                "Textbelt sends text reminders to the phone numbers people have added and passes back replies. It receives the phone number and the text of each message, which names the shift, its time and place.",
                "Canvas, the district's learning management system, supplies the student list and receives each student's ASB grade score, so it can be posted in the school's own course.",
                "Google provides the Continue with Google option and receives only what a sign-in request involves.",
              ]}
            />,
            "Inside the school, information is visible only to the people who need it: you see your own, and the Activities Director and the ASB staff and officers they authorize see what they need to run shifts and hours. Beyond all of these, we share information only when the law requires it, to protect the safety of a student, or if the district takes over running Gatsby.",
          ],
        },
        {
          heading: "Students, parents and FERPA",
          body: [
            "Most Gatsby users are students under 18. Gatsby is used only as part of the school's activities program and at the school's direction. The school, not the student, decides to use it, and acts as the consenting party in the place of a parent for this school purpose, consistent with the Children's Online Privacy Protection Act (COPPA). Under the Family Educational Rights and Privacy Act (FERPA), the ASB uses Gatsby as a school official with a legitimate educational interest, and the information stays under the school's direction. Student information is not used for advertising, is not used to build profiles beyond the school's own purposes, and is never sold, in line with California's Student Online Personal Information Protection Act (SOPIPA). Gatsby does not ask for more information than the activity needs.",
            "A parent or guardian may ask the activities office to review what Gatsby holds about their student, correct it, turn off texts, or delete it, and may refuse any further collection. Email phamma@esuhsd.org or call the school's main office.",
          ],
        },
        {
          heading: "Storage and security",
          body: [
            "Information is stored in a Supabase database and served from Vercel, both over encrypted connections (HTTPS), and Supabase encrypts stored data at rest. Gatsby stores no passwords: you sign in with Google or with an emailed code that expires after ten minutes. Access inside the database is limited by role, so a student sees only their own signups and hours, phone numbers are readable only by the person who added them and by the server that sends texts, and school staff see only what the ASB gives them. Changes to who has access are logged. No system is perfectly secure, and if we learn that your information has been exposed we will tell the school and you as the law requires.",
          ],
        },
        {
          heading: "How long we keep it, and deleting it",
          body: [
            "Hours and signups are kept while a student is enrolled or a staff member works at the school, because the hours count toward grades and stipends, for as long as the school needs them for those records, and are deleted when the school no longer needs them or when you ask, as described below. Text records are kept as part of that history. Sign-in attempt records are kept for at most one day, and a phone confirmation code expires within minutes.",
            "You can ask at any time to see, correct or delete your information, or to remove your phone number or Google account details, by emailing phamma@esuhsd.org from your school address or having a parent or guardian do so. You can also remove your phone number yourself in the app and turn off browser notifications in your browser. We confirm who is asking, act within 30 days, and delete the information from Gatsby and its database, except for what the school must keep as a record, such as a grade already posted to Canvas. Deleting your account also deletes the Google details Supabase holds for it. You can also revoke Gatsby's access to your Google account any time at myaccount.google.com/permissions.",
          ],
        },
        {
          heading: "Cookies and similar storage",
          body: [
            "Gatsby sets only the cookies it needs. One keeps you signed in and is refreshed as you use the app, and a second, lasting ten minutes, remembers which page you were going to while you sign in with Google. Your browser also remembers the last email you typed on the sign-in page so you do not have to type it again, and a service worker lets your browser show push reminders if you turn them on. Gatsby has no advertising, no analytics and no tracking tools, and it does not follow you to other sites.",
          ],
        },
        {
          heading: "Changes to this policy",
          body: [
            "If this policy changes, the new version will be posted on this page with a new effective date.",
          ],
        },
        {
          heading: "Contact",
          body: [
            <>
              Questions go to phamma@esuhsd.org or the ASB activities office at Santa Teresa High School, 6150 Snell Avenue, San Jose, CA 95123. The rules for using Gatsby are in the{" "}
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
