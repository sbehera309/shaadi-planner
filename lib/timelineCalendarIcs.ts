import { WeddingEvent } from './types';
import { computeTimelineSchedule, parseTimeToMinutes } from './timelinePresets';

const escapeIcsText = (text: string): string =>
  text
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');

/**
 * Formats a floating local date-time (YYYYMMDDTHHMMSS) so Apple Calendar,
 * Google Calendar, and Outlook always display the exact wedding wall-clock time
 * without timezone drift.
 */
const formatLocalIcsDateTime = (baseIsoDate: string, totalMinutesFromMidnight: number): string => {
  const [y, m, d] = baseIsoDate.split('-').map(Number);
  const dayOffset = Math.floor(totalMinutesFromMidnight / 1440);
  const minsInDay = ((totalMinutesFromMidnight % 1440) + 1440) % 1440;
  const dt = new Date(y, m - 1, d + dayOffset);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  const hh = String(Math.floor(minsInDay / 60)).padStart(2, '0');
  const mi = String(minsInDay % 60).padStart(2, '0');
  return `${yy}${mm}${dd}T${hh}${mi}00`;
};

const formatUtcStamp = (): string => {
  const now = new Date();
  return (
    now.getUTCFullYear().toString() +
    String(now.getUTCMonth() + 1).padStart(2, '0') +
    String(now.getUTCDate()).padStart(2, '0') +
    'T' +
    String(now.getUTCHours()).padStart(2, '0') +
    String(now.getUTCMinutes()).padStart(2, '0') +
    String(now.getUTCSeconds()).padStart(2, '0') +
    'Z'
  );
};

export interface BuildTimelineIcsOptions {
  coupleTitle: string;
  events: WeddingEvent[];
  reminderMinutes: number; // 0 = no alarm
  filterQuery?: string; // optional filter matching title, participants, leadPerson, or location
}

export function buildTimelineIcsContent({
  coupleTitle,
  events,
  reminderMinutes,
  filterQuery = '',
}: BuildTimelineIcsOptions): { ics: string; count: number } {
  const dtStamp = formatUtcStamp();
  const q = filterQuery.trim().toLowerCase();
  const vevents: string[] = [];

  events.forEach((ev) => {
    const segs = ev.runOfShow || [];
    if (segs.length === 0) return;

    const baseDate =
      ev.date && /^\d{4}-\d{2}-\d{2}$/.test(ev.date.trim())
        ? ev.date.trim()
        : new Date().toISOString().split('T')[0];

    const { items } = computeTimelineSchedule(segs, parseTimeToMinutes(ev.startTime));

    items.forEach((seg, idx) => {
      if (q) {
        const haystack = [
          seg.title,
          seg.participants || '',
          seg.leadPerson || '',
          seg.location || '',
          seg.notes || '',
          ev.name,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return;
      }

      const dtStart = formatLocalIcsDateTime(baseDate, seg.startMins);
      const dtEnd = formatLocalIcsDateTime(baseDate, seg.endMins);
      const summary = `${ev.name}: ${seg.title}`;
      const locationParts = [seg.location, ev.venueName, ev.venueAddress].filter(
        (p) => p && !p.toLowerCase().includes('tbd')
      );
      const locationStr = locationParts.join(' — ');

      const descLines = [
        `${coupleTitle} — ${ev.name} Run-of-Show`,
        seg.isParallelActive
          ? `Timing: Runs in parallel${seg.offsetMinutes ? ` (+${seg.offsetMinutes} min stagger)` : ''}`
          : '',
        seg.participants ? `Involved: ${seg.participants}` : '',
        seg.leadPerson ? `Lead / Vendor: ${seg.leadPerson}` : '',
        seg.songOrCue ? `Song / DJ Cue: ${seg.songOrCue}` : '',
        seg.notes ? `Notes: ${seg.notes}` : '',
      ].filter(Boolean);

      const lines = [
        'BEGIN:VEVENT',
        `UID:${ev.id}-${seg.id}-${idx}@vivaah.app`,
        `DTSTAMP:${dtStamp}`,
        `DTSTART:${dtStart}`,
        `DTEND:${dtEnd}`,
        `SUMMARY:${escapeIcsText(summary)}`,
        ...(locationStr ? [`LOCATION:${escapeIcsText(locationStr)}`] : []),
        `DESCRIPTION:${escapeIcsText(descLines.join('\n'))}`,
      ];

      if (reminderMinutes > 0) {
        lines.push(
          'BEGIN:VALARM',
          `TRIGGER:-PT${reminderMinutes}M`,
          'ACTION:DISPLAY',
          `DESCRIPTION:${escapeIcsText(`Up next in ${reminderMinutes} min: ${seg.title}`)}`,
          'END:VALARM'
        );
      }

      lines.push('END:VEVENT');
      vevents.push(lines.join('\r\n'));
    });
  });

  const calName = filterQuery.trim()
    ? `${coupleTitle} — ${filterQuery.trim()} Schedule`
    : `${coupleTitle} — Wedding Run-of-Show`;

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Vivaah Wedding Planner//Event Run-of-Show//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(calName)}`,
    ...vevents,
    'END:VCALENDAR',
  ].join('\r\n');

  return { ics, count: vevents.length };
}

export function downloadTimelineIcs(icsContent: string, filename: string) {
  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename.endsWith('.ics') ? filename : `${filename}.ics`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
