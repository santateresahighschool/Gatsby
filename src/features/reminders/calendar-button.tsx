"use client";

import { useSchoolClock } from "@/lib/school-clock";
import { Button } from "@/ui/button";
import { buildIcs, googleCalendarUrl, zonedToDate, type CalendarShift } from "./ics";

type Shift = { id: string; title: string; date: string; start: string; end: string; location: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Real signups download from the server route; fixture shifts carry the same file inline.
export function CalendarButton({ shift }: { shift: Shift }) {
  const { tz } = useSchoolClock();
  const cal: CalendarShift = {
    uid: shift.id,
    title: shift.title,
    location: shift.location || undefined,
    startsAt: zonedToDate(shift.date, shift.start, tz),
    endsAt: zonedToDate(shift.date, shift.end, tz),
  };

  const ics = UUID.test(shift.id)
    ? `/api/reminders/ics/${shift.id}`
    : `data:text/calendar;charset=utf-8,${encodeURIComponent(buildIcs(cal))}`;

  return (
    <div className="mb-3 grid grid-cols-2 gap-3 max-[359px]:grid-cols-1 min-[900px]:mb-0 min-[900px]:mr-auto min-[900px]:flex min-[900px]:gap-2">
      <a href={googleCalendarUrl(cal, tz)} target="_blank" rel="noreferrer" className="contents">
        <Button size="sheet" variant="outline" tabIndex={-1} className="px-2">
          Google Calendar
        </Button>
      </a>
      <a href={ics} download="gatsby-shift.ics" className="contents">
        <Button size="sheet" variant="outline" tabIndex={-1} className="px-2">
          Other calendar
        </Button>
      </a>
    </div>
  );
}
