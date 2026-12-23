const REMIND_MINUTES = 10;

const stamp = (date) => date.toISOString().replace(/[-:]|\.\d{3}/g, "");
const escapeText = (text) => text.replace(/[\\;,]/g, "\\$&").replace(/\n/g, "\\n");

// A calendar file with one event and a reminder shortly before it starts.
export function createCalendarEvent({ start, end, title, details }) {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//ISS Tracker//EN",
    "BEGIN:VEVENT",
    `UID:iss-${stamp(start)}@iss-tracker-hub`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${escapeText(title)}`,
    `DESCRIPTION:${escapeText(details)}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeText(title)}`,
    `TRIGGER:-PT${REMIND_MINUTES}M`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

export function downloadCalendarEvent(event) {
  const url = URL.createObjectURL(new Blob([createCalendarEvent(event)], { type: "text/calendar" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "iss.ics";
  link.click();
  // Safari still reads the file for a moment after the click.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
