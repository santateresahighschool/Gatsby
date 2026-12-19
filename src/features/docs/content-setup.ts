import type { Doc } from "./types";

export const SETUP: Doc[] = [
  {
    slug: "getting-started",
    group: "Get set up",
    title: "Getting started",
    description: "Start your school, pick its address and invite your students and staff.",
    sections: [
      {
        heading: "Start your school",
        body: [
          "Open [ourgatsby.com/start](/start) and sign in with your school email. A Gmail or other webmail address is turned away, because Gatsby ties a school to the email domain it gave you. If you land there with the wrong one, choose Use a different email.",
          "The form asks for a School name, which is how the school appears everywhere, and an address, covered next. Time zone decides when a shift starts, when reminders go out and what counts as today. The approval box confirms that a teacher or administrator at the school agrees to use Gatsby for people with your school's email addresses, and it points to the [Terms](/terms). A short check that you are a person comes last, before the Start your school button.",
          "You become the school's first admin and land in the console. Your own email domain becomes the staff domain. Student domains start empty, and only Gatsby can change either one for now, so write to hello@ourgatsby.com if your students use a different domain from your staff.",
        ],
      },
      {
        heading: "Your address",
        body: [
          "Every school gets its own address, like lhs.ourgatsby.com for Lincoln High School. Gatsby suggests the initials of your school's name and checks as you type whether the address is free. Use 2 to 20 lowercase letters, numbers or single hyphens, with no hyphen at either end. Words such as www, app, docs, help and admin are held back for Gatsby itself.",
          "Pick it carefully. The address goes on posters, kiosk QR codes and calendar links, so it cannot be changed later.",
        ],
      },
      {
        heading: "Invite students and staff",
        body: [
          "The home page of the console opens with a Set up checklist of three steps: add students, make your first shift and share the student link, with Connect Canvas and Invite staff as optional extras below. Each has its button right there, and the list goes away once the three are done and every student on the roster has joined.",
          "Links live in Settings under Invite. There is one link for students and one for staff, each with Copy, QR and New link. New link kills the old one and makes a fresh one, which is what you do if a link ends up somewhere it should not be. See [Share the join link](/docs/share-join-link) for the whole story.",
        ],
        steps: [
          "Open Settings and find Invite, or press Command K and choose Invite.",
          "Copy the Students link and post it in your class page or share the QR code from the checklist. A student who opens it signs in, confirms their name, picks a grade and taps Join.",
          "Copy the Staff link for teachers and advisors. People who open it wait under Waiting for approval until an admin presses Approve, and Decline removes them.",
          "To add a whole class at once instead, use [Import students](/docs/import-students).",
        ],
      },
      {
        heading: "Who can do what",
        body: [
          "A person is either staff or a student. An admin is a staff person with the admin flag and can do everything. Other staff start with nothing and are given specific powers, such as planning shifts, reviewing hours, running the door or messaging, each over the whole school or one group. The last admin can never be removed, so you cannot lock yourself out.",
        ],
      },
    ],
  },
  {
    slug: "connect-canvas",
    group: "Get set up",
    title: "Connect Canvas",
    description: "Connect your Canvas course with an access token, and cut it off whenever you like.",
    sections: [
      {
        heading: "What it is for",
        body: [
          "Gatsby counts confirmed volunteer hours and Canvas holds the gradebook, so connecting them is how hours reach your grades without typing scores by hand. It is optional, and Gatsby works fully without it. Only an admin can connect.",
        ],
      },
      {
        heading: "Make an access token and connect",
        body: ["Sign in to Canvas as the teacher of the course, because the token can only manage grades where you can. Then press Connect on the Connect Canvas step of the Set up checklist on the console home, or Connect on the Canvas row in Settings. The panel walks through the same steps."],
        steps: [
          "Open your course in Canvas, copy its address from the browser bar, like https://yourschool.instructure.com/courses/12345, and paste it into Your Canvas course address.",
          "Press Open Canvas settings, which appears once the address is in and opens your own Canvas settings in a new tab.",
          "Scroll to Approved Integrations and click New Access Token.",
          "Type Gatsby as the purpose, and leave Expires blank or set it to the end of the school year.",
          "Click Generate Token and copy it now, because Canvas shows it only once.",
          "Back in Gatsby, paste the token into Access token and press Connect. Gatsby checks it against the course and shows the course name and how many students it has, so you know it found the right one. If something is off, the message under the field says whether the address or the token is the problem.",
        ],
      },
      {
        heading: "Why a token",
        body: [
          "The token is a personal key you create in your own Canvas account. It acts as you, so it can do what you can do in your course and nothing more, and you can delete it in Canvas at any moment. A sign-in button would need your district's Canvas admin to register Gatsby first, while a token works the day you sign up.",
          "If your Canvas settings have no New Access Token button, your district has turned tokens off. Email us from the link in the panel and we will set up a grade file you upload to Canvas yourself.",
        ],
      },
      {
        heading: "What Gatsby reads and writes",
        body: [
          "Connecting makes one read-only check of the course to confirm the token works and to learn the course's name and student count, which then show as the connected course. The token is stored encrypted on the server and never returns to a browser, so no teacher or student can see it.",
          "Nothing is written to Canvas yet. Connecting saves the connection and lets you pull your students from the course on the [importer](/docs/import-students). Coming: hours kept in assignments Gatsby creates itself and writes only to, never to another assignment or course, a preview of each score that you confirm before anything is sent, matching Canvas students to your roster by school email, and an undo for a sent batch. Canvas sync in Settings starts off and will pause or resume sending once it ships.",
        ],
      },
      {
        heading: "Disconnect or revoke",
        body: [
          "To disconnect, open Settings, press Reconnect on the Canvas row and choose Disconnect, then confirm, which deletes the stored token. There is no Undo, because bringing it back would need the token again, so Reconnect asks for it afresh.",
          "To cut Gatsby off from the Canvas side, go to Account, Settings, Approved Integrations in Canvas and delete the token. Gatsby can no longer read or write, and your Canvas grades stay as they are.",
        ],
      },
    ],
  },
  {
    slug: "import-students",
    group: "Get set up",
    title: "Import students",
    description: "Bring in a roster from a spreadsheet in one step you can undo.",
    sections: [
      {
        heading: "Open the importer",
        body: [
          "Only admins can import. Press Command K and choose Import roster, or press Import roster on the Add students step of the Set up checklist. An empty Students list offers the same button.",
        ],
      },
      {
        heading: "Bring in the file",
        body: [
          "Drop a CSV onto the page, or copy rows from Google Sheets or Excel and paste anywhere on the page. Both comma and tab separated text work, and .csv, .tsv and .txt files are accepted.",
          "Gatsby reads the header row and understands the usual names. Name, Full name or Student for a single name column (written as Last, First it is flipped for you), or separate First and Last. Email, Student email or School email. Grade, Grade level or Year, where Grade 11 and 11th both read as 11. With no header row, Gatsby finds the email column by looking for the at sign. Phone numbers are not part of a roster, so leave them out.",
        ],
      },
      {
        heading: "Check the preview, then import",
        body: [
          "Nothing is saved yet. The preview counts what is new, what is already on your roster, what was rejected and what uses an email from another domain. Rejected rows list their row number and a word for the reason, either name, email, grade (only 9 to 12 is accepted) or twice for an address repeated further down the file.",
          "An address already on your roster is left alone, including a staff member, and repeats inside the file count once. Addresses are lowercased. Off-domain addresses are allowed and only counted, so you can spot a typo. A file can hold up to 3000 rows.",
          "Press Import with the number of new students on the button. You get a toast with Undo. Undo removes only the students this import added, and only those nobody has touched yet. Anyone who has already signed in, joined a shift or earned hours stays.",
        ],
      },
      {
        heading: "Or pull them from Canvas",
        body: [
          "Once Canvas is [connected](/docs/connect-canvas), the importer opens with a Pull students from Canvas button above the drop zone, and without a connection it says Use Canvas? with a link to Settings. Press it and Gatsby lists the course's sections as chips, all on to start. Switch off any class you do not want on Gatsby, then press Review.",
          "From there it is the same preview, with names, school emails and periods filled in for you, and the same Import button and Undo as a file.",
        ],
      },
    ],
  },
  {
    slug: "share-join-link",
    group: "Get set up",
    title: "Share the join link",
    description: "Copy the student link or its QR code, keep it safe, and see what a student does when they open it.",
    sections: [
      {
        heading: "Find your links",
        body: [
          "Each school has one link for students and one for staff. They live in Settings under Invite, and the Share with students step of the Set up checklist on Today has the same Copy link and QR code buttons. Command K and Invite jumps straight to them.",
        ],
        steps: [
          "Open Settings and find Invite.",
          "On the Students row, press Copy to put the link on your clipboard, or QR for a code students scan with their phone camera.",
          "Paste the link on your class page or in the group chat, or print the QR code on a poster.",
        ],
      },
      {
        heading: "If a link ends up somewhere it should not",
        body: [
          "Press New link on the row, then Replace. The old link and any QR code you printed stop working at once, so print the new one. Press Keep it to change your mind. Students who already joined stay joined.",
        ],
      },
      {
        heading: "What a student sees",
        body: [
          "The link opens a page that names your school, so a student knows they are in the right place. They sign in with Continue with Google or Email me a code, then give their name, grade, ASB period and, if you have groups, which ones they are in, and press Join. An email from outside your school's domain is turned away with a line saying to use their school email. [For students](/docs/for-students) shows their side.",
        ],
      },
      {
        heading: "The staff link",
        body: [
          "Staff who open the staff link do not get in on their own. They wait under Waiting for approval in Settings, where an admin presses Approve or Decline, and Today shows how many are waiting. Decline can be undone from the toast.",
        ],
      },
    ],
  },
];
