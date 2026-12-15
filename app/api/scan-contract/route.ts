import { NextRequest, NextResponse } from 'next/server';
import { extractText } from 'unpdf';
import { Vendor, VendorAddOn, VendorEventCoverage } from '@/lib/types';
import { VENDOR_CATEGORY_SPECS } from '@/lib/vendorCategorySpecs';
import { PRELOADED_CURATED_VENDORS } from '@/lib/preloadedVendors';

export const runtime = 'nodejs';
export const maxDuration = 45;

export interface ScannedVendorPayload {
  name: string;
  category: Vendor['category'];
  contactPerson: string;
  phone: string;
  email: string;
  agreedAmount: number;
  depositPaid: number;
  status: Vendor['status'];
  notes: string;
  deliverables: string[];
  quoteExpiresAt?: string;
  categoryDetails: Record<string, string | boolean>;
  eventBreakdown: VendorEventCoverage[];
  addOns: VendorAddOn[];
  curatedVendorId?: string;
}

const VALID_CATEGORIES: Vendor['category'][] = [
  'Catering',
  'Mandap & Floral Decorator',
  'Choreographer & DJ',
  'Photographer & Cinematographer',
  'Bridal MUA & Hair',
  'Mehendi Artist',
  'Pandit Ji',
  'Baraat & Farewell Transport',
  'Live Musicians (Nathswaram/Shehnai)',
  'Wedding Planner & Coordinator',
  'Trousseau / Attire',
];

function buildCategorySchemaPrompt(): string {
  return VALID_CATEGORIES.map((cat) => {
    const spec = VENDOR_CATEGORY_SPECS[cat];
    if (!spec) return `- "${cat}"`;
    const fieldsDesc = spec.fields
      .map((f) => `${f.key} (${f.type}: ${f.label})`)
      .join(', ');
    return `- "${cat}": categoryDetails keys => ${fieldsDesc}`;
  }).join('\n');
}

function buildAiSystemPrompt(hintCategory?: string): string {
  return `You are an expert South Asian / Desi-American wedding contract analyzer.
Extract structured vendor details from the uploaded contract or quote into strict JSON matching this exact shape:
{
  "name": "Vendor / Company / Studio Name (NOT the bride/groom client name)",
  "category": one of ${JSON.stringify(VALID_CATEGORIES)},
  "contactPerson": "Lead artist / vendor contact person name (NOT the client)",
  "phone": "Vendor phone number if listed (NOT the client's phone)",
  "email": "Vendor business email (e.g. info@..., bookings@..., NOT the client's email)",
  "agreedAmount": number (Grand Total contract amount including mandatory gratuity/tax/travel if shown, 0 if unknown),
  "depositPaid": number (Retainer / initial deposit amount due upon signing if shown, 0 if unknown),
  "status": "confirmed" if this is a signed/finalized contract agreement, otherwise "negotiating",
  "notes": "Concise 2-4 line summary of key contract terms, payment schedule dates, cancellation/headcount deadlines, and important clauses",
  "deliverables": ["array of 3-8 concise bullet deliverables included in the contract"],
  "quoteExpiresAt": "YYYY-MM-DD if quote expiration date is stated, else empty string",
  "categoryDetails": { /* ONLY use the exact keys defined below for the chosen category */ },
  "eventBreakdown": [
    { "id": "ev-1", "eventName": "Event or Line Item", "hours": "e.g. 5 hrs or Qty 2", "teamSize": "e.g. 1 Lead Artist", "rate": "e.g. $150/svc", "priceLabel": "e.g. $3,000" }
  ],
  "addOns": [
    { "id": "ao-1", "name": "Optional / Day-Of Add-On Name", "price": 300, "notes": "short note", "selected": false }
  ]
}

Category-specific categoryDetails keys:
${buildCategorySchemaPrompt()}

Rules:
- Distinguish the VENDOR from the CLIENT (bride/groom). Never put the client's name, email, or phone in vendor fields.
- For numbers (agreedAmount, depositPaid, addOns.price), return plain numbers without $ or commas.
- For boolean categoryDetails keys, return true or false.
- If a hint category is provided ("${hintCategory || ''}"), prefer it unless the contract is clearly a different category.
- Return ONLY valid JSON with no markdown fences.`;
}

function parseJsonSafely(raw: string): any | null {
  try {
    return JSON.parse(raw);
  } catch {
    const start = raw.indexOf('{');
    const end = raw.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(raw.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function tryGeminiDirectExtraction(params: {
  base64: string;
  mimeType: string;
  extractedText: string;
  hintCategory?: string;
}): Promise<any | null> {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  if (!apiKey) return null;

  const isSupportedInline =
    params.mimeType === 'application/pdf' || params.mimeType.startsWith('image/');

  const parts: any[] = [{ text: buildAiSystemPrompt(params.hintCategory) }];
  if (isSupportedInline) {
    parts.push({
      inline_data: {
        mime_type: params.mimeType,
        data: params.base64,
      },
    });
  } else if (params.extractedText) {
    parts.push({ text: `CONTRACT TEXT:\n${params.extractedText.slice(0, 40000)}` });
  } else {
    return null;
  }

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.1,
          },
        }),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    return typeof text === 'string' ? parseJsonSafely(text) : null;
  } catch {
    return null;
  }
}

async function tryVercelAiGatewayExtraction(params: {
  base64: string;
  mimeType: string;
  extractedText: string;
  hintCategory?: string;
}): Promise<any | null> {
  const token = process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN;
  if (!token) return null;

  const isImage = params.mimeType.startsWith('image/');
  if (!isImage && !params.extractedText.trim()) return null;

  const userContent: any = isImage
    ? [
        { type: 'text', text: 'Extract the wedding vendor contract details as JSON.' },
        { type: 'image_url', image_url: { url: `data:${params.mimeType};base64,${params.base64}` } },
      ]
    : `Extract the wedding vendor contract details from this text:\n\n${params.extractedText.slice(0, 35000)}`;

  try {
    const res = await fetch('https://ai-gateway.vercel.sh/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        temperature: 0.1,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: buildAiSystemPrompt(params.hintCategory) },
          { role: 'user', content: userContent },
        ],
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content;
    return typeof text === 'string' ? parseJsonSafely(text) : null;
  } catch {
    return null;
  }
}

// -------------------------------------------------------------
// Deterministic Smart Contract Parser (Zero-Key Fallback)
// -------------------------------------------------------------
function parseDollar(str: string): number {
  const cleaned = str.replace(/[^0-9.]/g, '');
  const num = parseFloat(cleaned);
  return isNaN(num) ? 0 : Math.round(num * 100) / 100;
}

function detectCategoryFromText(text: string, hintCategory?: string): Vendor['category'] {
  const lower = text.toLowerCase();
  const scores: Array<{ cat: Vendor['category']; hits: number }> = [
    {
      cat: 'Bridal MUA & Hair',
      hits: ['makeup', 'hair styling', 'airbrush', 'eyelashes', 'dupatta', 'bridal party', 'hair trial', 'cinderella bridez', 'mascara', 'blow-dry'].filter((k) => lower.includes(k)).length,
    },
    {
      cat: 'Photographer & Cinematographer',
      hits: ['photographer', 'videographer', 'cinematograph', 'highlight film', 'teaser film', 'drone', 'raw photos', 'wedding album', 'same day edit', 'phulkari'].filter((k) => lower.includes(k)).length,
    },
    {
      cat: 'Mandap & Floral Decorator',
      hits: ['mandap', 'floral', 'centerpiece', 'sweetheart stage', 'aisle runner', 'draping', 'decor', 'nirali', 'partyland'].filter((k) => lower.includes(k)).length,
    },
    {
      cat: 'Catering',
      hits: ['catering', 'per plate', 'per guest', 'chaat', 'menu tasting', 'appetizer', 'entree', 'buffet', 'chafing', 'mithai'].filter((k) => lower.includes(k)).length,
    },
    {
      cat: 'Choreographer & DJ',
      hits: ['dj', 'mc', 'dhol', 'uplight', 'led wall', 'baraat sound', 'cold spark', 'turntable', 'sound system', 'roadshow'].filter((k) => lower.includes(k)).length,
    },
    {
      cat: 'Wedding Planner & Coordinator',
      hits: ['day-of coordination', 'month-of coordination', 'wedding planner', 'master timeline', 'rehearsal', 'detailed affairs', 'tum hi ho'].filter((k) => lower.includes(k)).length,
    },
    {
      cat: 'Mehendi Artist',
      hits: ['mehendi', 'mehndi', 'henna', 'organic cone', 'sangeet guests'].filter((k) => lower.includes(k)).length,
    },
    {
      cat: 'Pandit Ji',
      hits: ['pandit', 'priest', 'puja', 'pooja', 'samagri', 'havan', 'pheras', 'vedic'].filter((k) => lower.includes(k)).length,
    },
    {
      cat: 'Baraat & Farewell Transport',
      hits: ['rolls royce', 'ghodi', 'baraat horse', 'limousine', 'chauffeur', 'vintage car', 'vidai car'].filter((k) => lower.includes(k)).length,
    },
  ];

  scores.sort((a, b) => b.hits - a.hits);
  if (scores[0].hits >= 2) return scores[0].cat;
  if (hintCategory && VALID_CATEGORIES.includes(hintCategory as Vendor['category'])) {
    return hintCategory as Vendor['category'];
  }
  return scores[0].hits > 0 ? scores[0].cat : 'Wedding Planner & Coordinator';
}

function deterministicParseContract(
  text: string,
  fileName: string,
  hintCategory?: string
): ScannedVendorPayload {
  const lower = text.toLowerCase();

  // 1. Check for a curated vendor match
  const curatedMatch = PRELOADED_CURATED_VENDORS.find((cv) => {
    const baseName = cv.name.toLowerCase().split('(')[0].trim();
    const shortWords = baseName.split(/\s+/).slice(0, 2).join(' ');
    return (
      lower.includes(baseName) ||
      (shortWords.length >= 6 && lower.includes(shortWords)) ||
      (cv.contactEmail && lower.includes(cv.contactEmail.toLowerCase())) ||
      (cv.instagramHandle && lower.includes(cv.instagramHandle.toLowerCase()))
    );
  });

  const category: Vendor['category'] =
    curatedMatch?.category || detectCategoryFromText(text, hintCategory);

  // 2. Vendor name
  const cleanedFileName = fileName
    .replace(/\.[^/.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\b(contract|agreement|quote|proposal|signed|final|copy)\b/gi, '')
    .trim();

  let name = curatedMatch?.name || '';
  if (!name) {
    const llcMatch = text.match(/([A-Z][A-Za-z0-9&' ]{2,45}\s+(?:LLC|INC\.?|STUDIOS?|FILMS?|EVENTS?|DECOR|CATERERS?|CATERING|BEAUTY|PRODUCTIONS?))/);
    if (llcMatch) {
      name = llcMatch[1].replace(/\s+(LLC|INC\.?)$/i, '').trim();
    } else {
      name = cleanedFileName || 'Scanned Vendor';
    }
  }

  // 3. Emails (prefer vendor/business domain over gmail/yahoo/icloud)
  const allEmails = Array.from(
    new Set(text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [])
  );
  const businessEmail =
    allEmails.find((e) => /^(info|bookings?|events?|contact|hello|weddings?|sales|studio)@/i.test(e)) ||
    allEmails.find((e) => !/@(gmail|yahoo|hotmail|outlook|icloud|aol)\./i.test(e)) ||
    curatedMatch?.contactEmail ||
    '';

  // 4. Phone (prefer curated or non-client phone)
  const phone = curatedMatch?.contactPhone || '';

  // 5. Lead / Contact Person
  let contactPerson = curatedMatch?.contactPerson || '';
  const teamLineMatch = text.match(/(?:Team|Lead Artist|Assigned Artist|Coordinator)\s*[:\-]?\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/);
  if (teamLineMatch && !/client|name|address/i.test(teamLineMatch[1])) {
    contactPerson = teamLineMatch[1].trim();
  }

  // 6. Contract Total / Grand Total
  let agreedAmount = 0;
  const grandTotalMatch =
    text.match(/GRAND\s+TOTAL[^\n$]*\$\s*([0-9,]+(?:\.[0-9]{2})?)/i) ||
    text.match(/TOTAL\s+(?:CONTRACT|INVESTMENT|AMOUNT|PACKAGE|PRICE)[^\n$]*\$\s*([0-9,]+(?:\.[0-9]{2})?)/i) ||
    text.match(/Total\s*:\s*\$\s*([0-9,]+(?:\.[0-9]{2})?)/i) ||
    text.match(/SUB[\-\s]?TOTAL[^\n$]*\$\s*([0-9,]+(?:\.[0-9]{2})?)/i);

  if (grandTotalMatch) {
    agreedAmount = parseDollar(grandTotalMatch[1]);
  } else {
    // Fallback: largest dollar amount under $250,000
    const allAmounts = (text.match(/\$\s*([0-9,]+(?:\.[0-9]{2})?)/g) || [])
      .map(parseDollar)
      .filter((n) => n >= 100 && n <= 250000);
    if (allAmounts.length > 0) {
      agreedAmount = Math.max(...allAmounts);
    }
  }

  // 7. Retainer / Deposit Paid
  let depositPaid = 0;
  const scheduledPaymentMatch = text.match(
    /On\s+[A-Z][a-z]{2,8}\s+\d{1,2},?\s+\d{4},?\s+in\s+the\s+amount\s+of\s+\$\s*([0-9,]+(?:\.[0-9]{2})?)/i
  );
  const explicitDepositMatch = text.match(
    /(?:retainer|deposit)\s+(?:amount|paid|due|payment)?[^\n$]{0,35}\$\s*([0-9,]+(?:\.[0-9]{2})?)/i
  );
  const percentRetainerMatch = text.match(/retainer\s+of\s+(\d{1,2})%/i);

  if (scheduledPaymentMatch) {
    depositPaid = parseDollar(scheduledPaymentMatch[1]);
  } else if (explicitDepositMatch) {
    depositPaid = parseDollar(explicitDepositMatch[1]);
  } else if (percentRetainerMatch && agreedAmount > 0) {
    const pct = parseInt(percentRetainerMatch[1], 10);
    if (pct > 0 && pct <= 100) {
      depositPaid = Math.round(agreedAmount * (pct / 100) * 100) / 100;
    }
  }

  // 8. Category-specific details (start from curated defaults if matched, then enrich from PDF!)
  const categoryDetails: Record<string, string | boolean> = {
    ...(curatedMatch?.defaultCategoryDetails || {}),
  };

  if (category === 'Bridal MUA & Hair') {
    const pkgMatch = text.match(/(Elite:\s*[^\n]+Package|Double\s+Diamond\s+Package|[A-Z][A-Za-z ]+Bridal\s+Package)/i);
    if (pkgMatch) {
      categoryDetails.leadArtist = contactPerson
        ? `${contactPerson} — ${pkgMatch[1].trim()}`
        : pkgMatch[1].trim();
    }
    const gratuityMatch = text.match(/GRATUITY\s*\((\d{1,2}%)\)[^\n$]*\$\s*([0-9,]+(?:\.[0-9]{2})?)/i);
    if (gratuityMatch) {
      categoryDetails.gratuityPolicy = `${gratuityMatch[1]} Mandatory Gratuity ($${gratuityMatch[2]})`;
      categoryDetails.mandatoryGratuity = true;
    } else if (/20%\s*gratuity/i.test(text)) {
      categoryDetails.mandatoryGratuity = true;
    }
    if (/makeup\s+trial|hair\s+trial/i.test(text)) categoryDetails.trialIncluded = true;
    if (/draping|jewelry/i.test(text)) categoryDetails.includesDraping = true;
    if (/airbrush|eyelash/i.test(text)) categoryDetails.includesAirbrushAndLashes = true;
    if (/hotel\s+room/i.test(text)) categoryDetails.hotelRoomRequired = true;
    if (/not\s+work\s+in\s+the\s+same\s+room/i.test(text)) categoryDetails.exclusiveRoomRule = true;
  } else if (category === 'Photographer & Cinematographer') {
    if (/drone/i.test(text)) categoryDetails.includesDrone = true;
    if (/raw\s+photos?/i.test(text)) categoryDetails.includesRawPhotos = true;
    if (/online\s+(?:photo|video)?\s*gallery/i.test(text)) categoryDetails.includesOnlineGallery = true;
    const hrsMatch = text.match(/(\d{1,2})\s+hours?\s+of\s+(?:photography|coverage)/i);
    if (hrsMatch) categoryDetails.coverageHours = `${hrsMatch[1]} hours`;
  }

  // 9. Payment dates / notes summary
  const paymentLines =
    text.match(/On\s+[A-Z][a-z]{2,8}\s+\d{1,2},?\s+\d{4},?\s+in\s+the\s+amount\s+of\s+\$[0-9,]+(?:\.[0-9]{2})?/gi) ||
    [];
  const noteParts: string[] = [];
  if (paymentLines.length > 0) {
    noteParts.push(`Payment Schedule: ${paymentLines.join(' | ')}`);
  }
  const balanceDueMatch = text.match(/balance\s+(?:payment\s+)?due\s+\d+\s+days\s+(?:prior|before)[^\n.]*/i);
  if (balanceDueMatch) {
    noteParts.push(balanceDueMatch[0].trim());
  }
  const countsDueMatch = text.match(/final\s+counts\s+due\s+\d+\s+days\s+(?:prior|before)[^\n.]*/i);
  if (countsDueMatch) {
    noteParts.push(countsDueMatch[0].trim());
  }
  const zelleMatch = text.match(/ZELLE\s*:[^\n]+/i);
  if (zelleMatch) {
    noteParts.push(zelleMatch[0].trim());
  }

  const isSignedContract = /contract\s+agreement|retainer|non-refundable|signatures/i.test(text);

  return {
    name,
    category,
    contactPerson,
    phone,
    email: businessEmail,
    agreedAmount,
    depositPaid,
    status: isSignedContract ? 'confirmed' : 'negotiating',
    notes:
      noteParts.join('\n') ||
      `Imported from ${fileName}. Please review extracted terms and payment details.`,
    deliverables: curatedMatch?.inclusions.slice(0, 5) || [],
    categoryDetails,
    eventBreakdown: curatedMatch?.defaultEventBreakdown
      ? curatedMatch.defaultEventBreakdown.map((e) => ({ ...e }))
      : [],
    addOns: curatedMatch?.defaultAddOns
      ? curatedMatch.defaultAddOns.map((a) => ({ ...a }))
      : [],
    curatedVendorId: curatedMatch?.id,
  };
}

function normalizeExtractedPayload(
  raw: any,
  fallback: ScannedVendorPayload
): ScannedVendorPayload {
  const category: Vendor['category'] = VALID_CATEGORIES.includes(raw?.category)
    ? raw.category
    : fallback.category;

  const curatedMatch = PRELOADED_CURATED_VENDORS.find(
    (cv) =>
      cv.id === fallback.curatedVendorId ||
      (raw?.name && cv.name.toLowerCase() === String(raw.name).toLowerCase())
  );

  const eventBreakdown: VendorEventCoverage[] = Array.isArray(raw?.eventBreakdown)
    ? raw.eventBreakdown
        .filter((r: any) => r && r.eventName)
        .map((r: any, idx: number) => ({
          id: String(r.id || `scan-ev-${idx + 1}`),
          eventName: String(r.eventName),
          hours: r.hours ? String(r.hours) : undefined,
          teamSize: r.teamSize ? String(r.teamSize) : undefined,
          rate: r.rate ? String(r.rate) : undefined,
          priceLabel: r.priceLabel ? String(r.priceLabel) : undefined,
        }))
    : fallback.eventBreakdown;

  const addOns: VendorAddOn[] = Array.isArray(raw?.addOns)
    ? raw.addOns
        .filter((a: any) => a && a.name)
        .map((a: any, idx: number) => ({
          id: String(a.id || `scan-ao-${idx + 1}`),
          name: String(a.name),
          price: Number(a.price) || 0,
          notes: a.notes ? String(a.notes) : undefined,
          selected: Boolean(a.selected),
        }))
    : fallback.addOns;

  const validStatus: Vendor['status'] = [
    'shortlisted',
    'contacted',
    'negotiating',
    'confirmed',
    'completed',
  ].includes(raw?.status)
    ? raw.status
    : fallback.status;

  return {
    name: String(raw?.name || fallback.name).trim(),
    category,
    contactPerson: String(raw?.contactPerson || fallback.contactPerson || '').trim(),
    phone: String(raw?.phone || fallback.phone || '').trim(),
    email: String(raw?.email || fallback.email || '').trim(),
    agreedAmount: Number(raw?.agreedAmount) > 0 ? Number(raw.agreedAmount) : fallback.agreedAmount,
    depositPaid: Number(raw?.depositPaid) >= 0 && raw?.depositPaid !== undefined ? Number(raw.depositPaid) : fallback.depositPaid,
    status: validStatus,
    notes: String(raw?.notes || fallback.notes || '').trim(),
    deliverables: Array.isArray(raw?.deliverables) && raw.deliverables.length > 0
      ? raw.deliverables.map((d: any) => String(d).trim()).filter(Boolean)
      : fallback.deliverables,
    quoteExpiresAt: raw?.quoteExpiresAt ? String(raw.quoteExpiresAt).trim() : fallback.quoteExpiresAt,
    categoryDetails: {
      ...fallback.categoryDetails,
      ...(raw?.categoryDetails && typeof raw.categoryDetails === 'object' ? raw.categoryDetails : {}),
    },
    eventBreakdown,
    addOns,
    curatedVendorId: curatedMatch?.id || fallback.curatedVendorId,
  };
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file');
    const hintCategory = String(formData.get('hintCategory') || '').trim() || undefined;

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: 'No contract file provided.' }, { status: 400 });
    }

    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json({ error: 'Contract file exceeds 10 MB limit.' }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const uint8 = new Uint8Array(arrayBuffer);
    const base64 = Buffer.from(arrayBuffer).toString('base64');
    const mimeType = file.type || (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'application/octet-stream');

    // 1. Extract text from PDF (for both AI Gateway text path and zero-key fallback)
    let extractedText = '';
    if (mimeType === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
      try {
        const result = await extractText(uint8, { mergePages: true });
        extractedText = typeof result.text === 'string' ? result.text : '';
      } catch (err) {
        console.warn('PDF text extraction warning:', err);
      }
    }

    const fallbackParsed = deterministicParseContract(extractedText, file.name, hintCategory);

    // 2. Try AI extraction (Gemini direct first, then Vercel AI Gateway)
    let aiRaw = await tryGeminiDirectExtraction({
      base64,
      mimeType,
      extractedText,
      hintCategory,
    });
    let engine: 'ai_gemini' | 'ai_gateway' | 'smart_parser' = 'smart_parser';

    if (aiRaw) {
      engine = 'ai_gemini';
    } else {
      aiRaw = await tryVercelAiGatewayExtraction({
        base64,
        mimeType,
        extractedText,
        hintCategory,
      });
      if (aiRaw) {
        engine = 'ai_gateway';
      }
    }

    const extracted = aiRaw
      ? normalizeExtractedPayload(aiRaw, fallbackParsed)
      : fallbackParsed;

    if (engine === 'smart_parser' && !extractedText.trim() && mimeType.startsWith('image/')) {
      return NextResponse.json({
        success: true,
        engine,
        warning:
          'This looks like an image-only file and AI vision isn\'t enabled yet — please review the pre-filled fields or upload the text PDF version for automatic extraction.',
        extracted,
      });
    }

    return NextResponse.json({
      success: true,
      engine,
      extracted,
    });
  } catch (err: any) {
    console.error('Contract scan failed:', err);
    return NextResponse.json(
      { error: err?.message || 'Failed to scan contract.' },
      { status: 500 }
    );
  }
}
