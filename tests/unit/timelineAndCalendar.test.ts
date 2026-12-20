import { describe, it, expect } from 'vitest';
import {
  computeTimelineSchedule,
  formatMinutesTo12h,
  formatDurationLabel,
  parseTimeToMinutes,
} from '@/lib/timelinePresets';
import {
  buildTimelineIcsContent,
  CALENDAR_SHARE_GROUPS,
} from '@/lib/timelineCalendarIcs';
import { TimelineSegment, WeddingEvent } from '@/lib/types';

describe('Event Timeline Math & Parallel Segments', () => {
  it('formats 12-hour times including midnight wrap-around and duration labels', () => {
    expect(formatMinutesTo12h(0)).toBe('12:00 AM');
    expect(formatMinutesTo12h(570)).toBe('9:30 AM');
    expect(formatMinutesTo12h(720)).toBe('12:00 PM');
    expect(formatMinutesTo12h(1110)).toBe('6:30 PM');
    expect(formatMinutesTo12h(1470)).toBe('12:30 AM'); // next day 00:30

    expect(formatDurationLabel(45)).toBe('45m');
    expect(formatDurationLabel(60)).toBe('1h');
    expect(formatDurationLabel(135)).toBe('2h 15m');
    expect(parseTimeToMinutes('18:30')).toBe(1110);
  });

  it('cascades sequential segments and overlaps parallel segments with optional stagger offset', () => {
    const segments: TimelineSegment[] = [
      {
        id: 's1',
        title: 'Wedding Ceremony Concludes',
        durationMinutes: 15,
        category: 'ritual',
      },
      {
        id: 's2',
        title: 'Invite Wedding Guests to Lunch',
        durationMinutes: 60,
        category: 'food',
      },
      {
        id: 's3',
        title: 'Family & Group Portraits at Mandap',
        durationMinutes: 45,
        category: 'photo',
        runsInParallel: true,
        offsetMinutes: 10,
      },
      {
        id: 's4',
        title: 'Vidaai Send-Off',
        durationMinutes: 30,
        category: 'ritual',
      },
    ];

    // Start at 12:00 PM (720)
    const schedule = computeTimelineSchedule(segments, 720);

    expect(schedule.items[0]).toMatchObject({ startLabel: '12:00 PM', endLabel: '12:15 PM', isParallelActive: false });
    expect(schedule.items[1]).toMatchObject({ startLabel: '12:15 PM', endLabel: '1:15 PM', isParallelActive: false });
    // Parallel segment starts at groupStart (12:15) + 10m = 12:25 PM, ends at 1:10 PM
    expect(schedule.items[2]).toMatchObject({ startLabel: '12:25 PM', endLabel: '1:10 PM', isParallelActive: true });
    // Next sequential segment waits for max(1:15 PM, 1:10 PM) = 1:15 PM
    expect(schedule.items[3]).toMatchObject({ startLabel: '1:15 PM', endLabel: '1:45 PM', isParallelActive: false });
    expect(schedule.totalSpanMinutes).toBe(105);
  });
});

describe('Apple Calendar ICS Export & Group Filtering', () => {
  const sampleEvent: WeddingEvent = {
    id: 'ev-rec-1',
    weddingId: 'w-1',
    name: 'Grand Reception',
    type: 'reception',
    date: '2027-10-15',
    startTime: '18:30',
    endTime: '23:30',
    venueName: 'Grand Estate Ballroom',
    venueAddress: '100 Main St, NJ',
    dressCode: 'Black Tie / Indian Formal',
    colorTheme: '#6366F1',
    bannerGradient: 'from-indigo-600 to-purple-900',
    description: 'Reception evening',
    coordinatorName: 'Lead Coordinator',
    coordinatorPhone: '555-000-1111',
    checklist: [],
    runOfShow: [
      {
        id: 'seg-1',
        title: 'Bridesmaids & Groomsmen Grand Entrance',
        durationMinutes: 10,
        category: 'entrance',
        participants: 'Bridesmaids, Groomsmen',
        songOrCue: 'Bhangra Mix',
      },
      {
        id: 'seg-2',
        title: "Parents' Welcome Speech",
        durationMinutes: 10,
        category: 'speech',
        participants: 'Bride & Groom Parents',
      },
    ],
  };

  it('generates valid RFC 5545 VCALENDAR with floating local timestamps and VALARM reminders', () => {
    const { ics, count } = buildTimelineIcsContent({
      coupleTitle: 'Ananya & Arjun',
      events: [sampleEvent],
      reminderMinutes: 15,
    });

    expect(count).toBe(2);
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('END:VCALENDAR');
    expect(ics).toContain('DTSTART:20271015T183000');
    expect(ics).toContain('DTEND:20271015T184000');
    expect(ics).toContain('TRIGGER:-PT15M');
    expect(ics).toContain('X-WR-CALNAME:Ananya & Arjun — Wedding Run-of-Show');
  });

  it('filters calendar events cleanly by group preset (e.g. parents vs bridesmaids)', () => {
    const parentsResult = buildTimelineIcsContent({
      coupleTitle: 'Ananya & Arjun',
      events: [sampleEvent],
      reminderMinutes: 10,
      filterQuery: 'parents',
    });
    expect(parentsResult.count).toBe(1);
    expect(parentsResult.ics).toContain("Parents' Welcome Speech");
    expect(parentsResult.ics).not.toContain('Bridesmaids & Groomsmen Grand Entrance');

    const bridesmaidsResult = buildTimelineIcsContent({
      coupleTitle: 'Ananya & Arjun',
      events: [sampleEvent],
      reminderMinutes: 0,
      filterQuery: 'bridesmaids',
    });
    expect(bridesmaidsResult.count).toBe(1);
    expect(bridesmaidsResult.ics).toContain('Bridesmaids & Groomsmen Grand Entrance');
    expect(bridesmaidsResult.ics).not.toContain('BEGIN:VALARM');
    expect(CALENDAR_SHARE_GROUPS.length).toBeGreaterThanOrEqual(5);
  });
});
