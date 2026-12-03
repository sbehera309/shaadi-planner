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

export interface CalendarGroupPreset {
  id: string;
  label: string;
  description: string;
  keywords: string[];
}

export const CALENDAR_SHARE_GROUPS: CalendarGroupPreset[] = [
  {
    id: 'all',
    label: 'Everyone (Full VIP Schedule)',
    description: 'Complete minute-by-minute Run-of-Show across all steps',
    keywords: [],
  },
  {
    id: 'parents',
    label: 'Parents & Immediate Family',
    description: 'Entrances, speeches, Milni, getting ready, portraits & key rituals',
    keywords: ['parent', 'mom', 'dad', 'family', 'milni', 'kanyadaan', 'vidaai', 'bidaai', 'speech', 'ceremony', 'cocktail', 'dinner'],
  },
  {
    id: 'bridesmaids',
    label: 'Bridesmaids',
    description: 'Hair/makeup/draping, first look, entrances, dances & bridal party portraits',
    keywords: ['bridesmaid', 'bridal party', 'moh', 'maid of honor', 'draping', 'makeup', 'hair', 'first look', 'lineup', 'group photo'],
  },
  {
    id: 'groomsmen',
    label: 'Groomsmen',
    description: 'Baraat lineup, groom getting ready, entrances, dances & bridal party portraits',
    keywords: ['groomsmen', 'groomsman', 'bridal party', 'best man', 'baraat', 'sehra', 'turban', 'groom', 'lineup', 'group photo'],
  },
  {
    id: 'dj_mc',
    label: 'DJ, MC & Entertainment',
    description: 'Sound check, MC name check, all entrances, song cues, speeches & performances',
    keywords: ['mc', 'dj', 'dhol', 'music', 'entrance', 'dance', 'speech', 'sound', 'mic', 'performance', 'trailer', 'nde', 'spark'],
  },
  {
    id: 'photo_video',
    label: 'Photo & Video Team',
    description: 'Getting ready, first look, portraits, entrances, cake, dances & film screenings',
    keywords: ['photo', 'video', 'cinema', 'portrait', 'first look', 'entrance', 'cake', 'dance', 'ceremony', 'baraat', 'vidaai', 'bidaai', 'trailer', 'nde'],
  },
];

export function matchesCalendarGroup(
  seg: {
    title: string;
    participants?: string;
    leadPerson?: string;
    location?: string;
    notes?: string;
    calendarGroups?: string[];
  },
  eventName: string,
  filterQuery: string
): boolean {
  const q = filterQuery.trim().toLowerCase();
  if (!q || q === 'all') return true;

  // Explicit tag match
  if (seg.calendarGroups && seg.calendarGroups.some((g) => g.toLowerCase() === q)) {
    return true;
  }

  const haystack = [
    seg.title,
    seg.participants || '',
    seg.leadPerson || '',
    seg.location || '',
    seg.notes || '',
    eventName,
  ]
    .join(' ')
    .toLowerCase();

  // Check curated group preset keywords first
  const preset = CALENDAR_SHARE_GROUPS.find(
    (g) => g.id.toLowerCase() === q || g.label.toLowerCase() === q
  );
  if (preset && preset.keywords.length > 0) {
    return preset.keywords.some((kw) => haystack.includes(kw));
  }

  // Fallback to direct substring match for custom names/groups
  return haystack.includes(q);
}

export interface BuildTimelineIcsOptions {
  coupleTitle: string;
  events: WeddingEvent[];
  reminderMinutes: number; // 0 = no alarm
  filterQuery?: string; // group id ('parents', 'bridesmaids', etc.) or free-text filter
  calendarLabelOverride?: string;
}

export function buildTimelineIcsContent({
  coupleTitle,
  events,
  reminderMinutes,
  filterQuery = '',
  calendarLabelOverride,
}: BuildTimelineIcsOptions): { ics: string; count: number } {
  const dtStamp = formatUtcStamp();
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
      if (!matchesCalendarGroup(seg, ev.name, filterQuery)) return;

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

  const matchedPreset = CALENDAR_SHARE_GROUPS.find(
    (g) => g.id.toLowerCase() === filterQuery.trim().toLowerCase()
  );
  const groupDisplay =
    calendarLabelOverride ||
    (matchedPreset && matchedPreset.id !== 'all'
      ? matchedPreset.label
      : filterQuery.trim() && filterQuery.trim().toLowerCase() !== 'all'
      ? filterQuery.trim()
      : 'Wedding Run-of-Show');

  const calName = `${coupleTitle} — ${groupDisplay}`;

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Vivaah Wedding Planner//Event Run-of-Show//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(calName)}`,
    `NAME:${escapeIcsText(calName)}`,
    'REFRESH-INTERVAL;VALUE=DURATION:PT1H',
    'X-PUBLISHED-TTL:PT1H',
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
