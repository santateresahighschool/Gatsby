import type { Metadata } from "next";
import { publicMetadata } from "@/features/home/meta";
import Link from "next/link";
import { LegalPage } from "@/features/legal/legal-page";

export const metadata: Metadata = publicMetadata("/privacy", "Privacy policy", "What Gatsby, the sign-up, check-in and volunteer hours product, collects, why, who processes it, and how long it is kept.");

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
      updated="December 18, 2026"
      intro="Gatsby is a sign-up, check-in and volunteer hours product run for the schools and organizations that use it. This page says exactly what it collects, including the Google account data it receives when you sign in with Google, why, who handles it for us, how long it is kept, and how to have it removed."
      sections={[
        {
          heading: "Who we are",
          body: [
            "Gatsby, at ourgatsby.com, is operated by Antiwhisper (antiwhisper.com). A school or organization decides to use Gatsby and directs how it is used, and its admins manage it for its students, staff and volunteers, while we run the service and process the information on that school or organization's behalf. For any question about this policy, or to ask us to access, correct or delete your data, email hello@ourgatsby.com. We reply within 5 business days and finish any request within 30 days. You can also ask your own school or organization, whose admins can reach us for you.",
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
                "Your email address is used to sign you in and to match you to the school roster, so that you land on the right screen as a student, volunteer or staff member.",
                "Your name is shown to you and to the admins of your school or organization who run shifts and hours, and it is saved on your Gatsby record if your email is not already on the roster.",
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
                "Roster details: your name, email address and role, and for students your grade level, loaded by your school or organization from its roster. This is also how an email sign-in code is matched to you.",
                "Shift activity: the shifts you sign up for, waitlist spots and cancellations, the times you check in and check out and the way you were checked in (the door code, a poster code, the kiosk or a teacher or admin), the hours credited to you, and any notes or hours you ask the admins to review.",
                "Check-in and the kiosk: the kiosk is a screen at the door that shows a rotating code. We record who checked in with it and when. Gatsby does not record your location. The kiosk's own network address is kept while the kiosk is in use and deleted 30 days after its last use. When you scan a code with your own phone, we briefly keep your phone's network address, its browser description and a random device identifier stored in a cookie, so one phone cannot check in a crowd, and delete them within a day.",
                "A mobile phone number, only if you opt in and confirm it with a code, so Gatsby can text you shift reminders and check-out prompts. We keep the number, the time and source of your opt-in, the text messages we send, and any reply you send. Teachers see only whether you opted in, never the number. The number is deleted when you turn texts off, reply STOP, or are removed from Gatsby. After a STOP we keep only a one-way fingerprint of the number, so we never text it again. A school may also load a staff member's number from its roster; it is never texted without an opt-in and the staff member can remove it by replying STOP.",
                "If you turn on notifications in your browser, the notification address and keys that your browser gives us, and the browser's description of itself, so Gatsby can send you a push reminder. The browser description is deleted after 30 days.",
                "Canvas data: for students, the ID of your Canvas account and how it was matched to you, and the grade score computed from your confirmed hours.",
                "For staff, the stipend hours your school or organization records for events you supervise, and a record of the access its admins grant to other staff and officers.",
                "Sign-in attempts: the email address typed, a one-way scrambled form of the network address and the time, kept for no more than a day to stop abuse. The scrambled value cannot be turned back into an address.",
                "Paper In: when an adviser photographs a paper sign-up sheet to add the names on it, the photo is passed through Gatsby's server to an AI model to be read, and the rows it reads are shown to the adviser to confirm. The photo can show names that students wrote down. Gatsby's server relays the photo and does not save a copy anywhere. It keeps only a record that a scan happened, who ran it, for which shift and which model read it, deleted after 1 year.",
                "Records from earlier sign-up sheets such as SignUpGenius, including names, emails, signups and hours, which a school or organization may send us to import so past hours are not lost.",
              ]}
            />,
            "Gatsby does not collect Social Security numbers, home addresses, precise location, health data or payment details, and apart from the sheet photo in Paper In, which is not saved, no photos, and students are never asked to post anything publicly.",
          ],
        },
        {
          heading: "How we use it",
          body: [
            "We use this information to let you sign up for shifts, check you in and out, count your hours, send the reminders you asked for, show admins which hours are confirmed, and, for students, post the confirmed hours as a grade in the school's Canvas course where the school has connected it. For staff we use it to total stipend hours. We also use it to keep Gatsby secure and to fix problems. We do not use it for advertising, we do not build profiles of anyone, and we do not sell it.",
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
                "Resend emails your six-digit sign-in code to your email address, so it receives that address and the message. It also carries the alerts our servers email to the operator when something breaks, which can quote an error message with email addresses masked.",
                "Textbelt sends text reminders to the phone numbers of people who opted in and passes back replies. It receives the phone number and the text of each message, which names the shift, its time and place.",
                "OpenRouter receives the photo of the sheet when Paper In is used and passes it to the model that reads it, currently Google's Gemma or Mistral's nano model. Gatsby asks OpenRouter to route each photo only to providers that keep no data and never train on it, and OpenRouter's own rules let that include a provider that keeps a request only to prevent abuse. The request carries the photo and a fixed instruction, and no account details.",
                "Cloudflare runs Turnstile, the check that keeps bots out of the sign-in and start-a-school forms. It receives your browser's request to load the check, and it can see network address and browser details as part of that. Our server also sends Cloudflare the check's result token and your network address to confirm it.",
                "The push service built into your browser, run by a company such as Apple, Google, Microsoft or Mozilla, delivers a push reminder, but only if you turn notifications on. It receives the notification address and keys your browser gave us and the text of the reminder.",
                "Canvas, the learning management system of a school that connects it, supplies the student list and receives each student's grade score, so it can be posted in the school's own course.",
                "Google provides the Continue with Google option, serving its sign-in button on the sign-in page, and receives only what that button and a sign-in request involve.",
              ]}
            />,
            "Inside the school, information is visible only to the people who need it: you see your own, and the admins of your school or organization, and the staff and officers they authorize, see what they need to run shifts and hours. Beyond all of these, we share information only when the law requires it, to protect the safety of a student, or if another operator takes over running Gatsby.",
          ],
        },
        {
          heading: "Students, parents and FERPA",
          body: [
            "Most Gatsby users are students under 18. Gatsby is used only as part of a school's activities program and at the school's direction. The school, not the student, decides to use it, and acts as the consenting party in the place of a parent for this school purpose, consistent with the Children's Online Privacy Protection Act (COPPA). Under the Family Educational Rights and Privacy Act (FERPA), the school uses Gatsby, and Gatsby acts as a school official with a legitimate educational interest, and the information stays under the school's direction. Student information is not used for advertising, is not used to build profiles beyond the school's own purposes, and is never sold, in line with California's Student Online Personal Information Protection Act (SOPIPA). Gatsby does not ask for more information than the activity needs.",
            "Gatsby is built for high schools. If a school uses it with a student under 13, the school gives consent for that school purpose in place of the parent, as the Federal Trade Commission's COPPA guidance allows, and we use that student's information only for the school and never for any commercial purpose of our own. We do not knowingly collect information from a child under 13 outside a school's use of Gatsby, and if we learn we have, we delete it.",
            "A parent or guardian may ask the school or its admins, or us directly, to review what Gatsby holds about their student, correct it, turn off texts, or delete it, and may refuse any further collection. Email hello@ourgatsby.com.",
            <>
              Schools and districts can read our full student data commitments, and our side of the California student data privacy agreement, on the{" "}
              <Link href="/student-data" className="font-medium text-ink underline decoration-line underline-offset-4">
                student data page
              </Link>
              .
            </>,
          ],
        },
        {
          heading: "Storage and security",
          body: [
            "Information is stored in a Supabase database and served from Vercel, both over encrypted connections (HTTPS), and Supabase encrypts stored data at rest. Gatsby stores no passwords: you sign in with Google or with an emailed code that expires after ten minutes. Access inside the database is limited by role, so a student sees only their own signups and hours, phone numbers are readable only by the person who added them and by the server that sends texts, and staff see only what their school or organization gives them. Changes to who has access are logged. No system is perfectly secure, and if we learn that your information has been exposed we will tell the school and you as the law requires.",
          ],
        },
        {
          heading: "How long we keep it, and deleting it",
          body: [
            "Hours and signups are kept while a student is enrolled or a staff member works at the school or organization, because the hours count toward grades and stipends. They are deleted when the school no longer needs them or when you ask, as described below. Some records are deleted on a schedule: text messages after 180 days, door scans and check-out questions after 90 days, staff alerts after 180 days, settings history and paper scans after 1 year, and a device's IP address and browser details after 30 days. Sign-in attempt records are kept for at most one day, and a phone confirmation code expires within minutes.",
            "You can ask at any time to see, correct or delete your information, or to remove your phone number or Google account details, by emailing hello@ourgatsby.com from the address you signed in with or having a parent or guardian do so. You can also turn off texts by replying STOP, which deletes your number, and turn off browser notifications in your browser. We confirm who is asking, act within 30 days, and delete the information from Gatsby and its database, except for what your school or organization must keep as a record, such as a grade already posted to Canvas. Deleting your account also deletes the Google details Supabase holds for it. You can also revoke Gatsby's access to your Google account any time at myaccount.google.com/permissions.",
            <>
              To start a request now, email us to{" "}
              <a href={`mailto:hello@ourgatsby.com?subject=${encodeURIComponent("Gatsby data export request")}`} className="font-medium text-ink underline decoration-line underline-offset-4">
                get a copy of your data
              </a>{" "}
              or to{" "}
              <a href={`mailto:hello@ourgatsby.com?subject=${encodeURIComponent("Gatsby data deletion request")}`} className="font-medium text-ink underline decoration-line underline-offset-4">
                delete it
              </a>
              . A copy comes back as a spreadsheet of your profile, signups, check-ins and hours.
            </>,
          ],
        },
        {
          heading: "Cookies and similar storage",
          body: [
            "Gatsby sets only the cookies it needs. One keeps you signed in and is refreshed as you use the app, and a second, lasting ten minutes, remembers which page you were going to while you sign in with Google. Scanning a check-in code sets a ten-minute cookie that holds the scan while you sign in, and a device cookie with a random identifier, so Gatsby can tell that check-ins come from different phones. Your browser also remembers the last email you typed on the sign-in page so you do not have to type it again, and a service worker lets your browser show push reminders if you turn them on. Gatsby has no advertising, no analytics and no tracking tools, and it does not follow you to other sites, so a browser's Do Not Track signal changes nothing about what it collects.",
          ],
        },
        {
          heading: "Changes to this policy",
          body: [
            "If this policy changes, the new version will be posted on this page with a new date. If a change would let us use student information in a way this policy does not already allow, we tell the schools that use Gatsby first and do not apply it to student information already collected without the school's consent.",
          ],
        },
        {
          heading: "Contact",
          body: [
            <>
              Questions go to hello@ourgatsby.com. The rules for using Gatsby are in the{" "}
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
