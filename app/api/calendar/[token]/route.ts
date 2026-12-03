import { NextRequest, NextResponse } from 'next/server';
import { buildTimelineIcsContent } from '@/lib/timelineCalendarIcs';
import { WeddingEvent } from '@/lib/types';

export const dynamic = 'force-dynamic';

/**
 * Recursively decodes a Firestore REST API document field value into plain JS.
 */
function decodeFirestoreValue(val: any): any {
  if (!val || typeof val !== 'object') return null;
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) {
    return (val.arrayValue.values || []).map(decodeFirestoreValue);
  }
  if ('mapValue' in val) {
    const out: Record<string, any> = {};
    const fields = val.mapValue.fields || {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return null;
}

export async function GET(
  request: NextRequest,
  context: { params: { token: string } }
) {
  const token = (context.params?.token || '').replace(/\.ics$/i, '').trim();
  if (!token || !/^[a-zA-Z0-9_-]{8,80}$/.test(token)) {
    return NextResponse.json({ error: 'Invalid calendar token' }, { status: 400 });
  }

  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  if (!projectId) {
    return NextResponse.json({ error: 'Firebase project not configured' }, { status: 500 });
  }

  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      projectId
    )}/databases/(default)/documents/public_calendars/${encodeURIComponent(token)}${
      apiKey ? `?key=${encodeURIComponent(apiKey)}` : ''
    }`;

    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) {
      return NextResponse.json(
        { error: 'Shared calendar not found or not published yet' },
        { status: res.status === 404 ? 404 : 502 }
      );
    }

    const rawDoc = await res.json();
    const fields = rawDoc?.fields || {};
    const coupleTitle: string = decodeFirestoreValue(fields.coupleTitle) || 'Wedding';
    const events: WeddingEvent[] = decodeFirestoreValue(fields.events) || [];

    const { searchParams } = new URL(request.url);
    const group = searchParams.get('group') || 'all';
    const eventId = searchParams.get('eventId') || '';
    const alertParam = searchParams.get('alert');
    const reminderMinutes =
      alertParam !== null && !isNaN(Number(alertParam))
        ? Math.max(0, Math.min(120, Number(alertParam)))
        : 10;

    const scopedEvents = eventId
      ? events.filter((e) => e.id === eventId)
      : events;

    const { ics } = buildTimelineIcsContent({
      coupleTitle,
      events: scopedEvents,
      reminderMinutes,
      filterQuery: group,
    });

    const safeFilename = `${coupleTitle}_${group}_Timeline`.replace(/[^a-zA-Z0-9]+/g, '_') + '.ics';

    return new NextResponse(ics, {
      status: 200,
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': `inline; filename="${safeFilename}"`,
        'Cache-Control': 'public, max-age=300, s-maxage=300',
      },
    });
  } catch (err) {
    console.error('Calendar feed error:', err);
    return NextResponse.json({ error: 'Failed to generate calendar feed' }, { status: 500 });
  }
}
