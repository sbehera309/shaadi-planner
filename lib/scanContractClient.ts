'use client';

const VERCEL_SAFE_UPLOAD_BYTES = 3.5 * 1024 * 1024; // Stay safely under Vercel's 4.5 MB function payload limit

export async function scanContractViaApi(params: {
  file: File;
  hintCategory?: string;
  weddingDate?: string;
  existingAgreedAmount?: number;
  existingDepositPaid?: number;
}): Promise<{
  success: boolean;
  engine?: string;
  warning?: string;
  extracted: any;
}> {
  const { file, hintCategory, weddingDate, existingAgreedAmount, existingDepositPaid } = params;
  const isPdf =
    file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

  let res: Response;

  // For large PDFs (> 3.5 MB), extract text in the browser first so we only send ~20 KB of JSON
  // and never hit Vercel's 4.5 MB serverless request payload limit (HTTP 413).
  if (isPdf && file.size > VERCEL_SAFE_UPLOAD_BYTES) {
    let extractedText = '';
    try {
      const { extractText } = await import('unpdf');
      const buf = await file.arrayBuffer();
      const result = await extractText(new Uint8Array(buf), { mergePages: true });
      extractedText = typeof result.text === 'string' ? result.text : '';
    } catch (err) {
      console.warn('Client PDF text extraction fallback failed:', err);
      throw new Error(
        'This PDF is larger than 3.5 MB and could not be read in the browser. Please try a compressed PDF under 4 MB.'
      );
    }

    res = await fetch('/api/scan-contract', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        extractedText: extractedText.slice(0, 120_000),
        fileName: file.name,
        mimeType: file.type || 'application/pdf',
        hintCategory: hintCategory || undefined,
        weddingDate: weddingDate || undefined,
        existingAgreedAmount: existingAgreedAmount || undefined,
        existingDepositPaid: existingDepositPaid || undefined,
      }),
    });
  } else if (file.size > VERCEL_SAFE_UPLOAD_BYTES) {
    throw new Error(
      'This image/document is larger than 3.5 MB for scanning. Please upload a PDF or smaller image (under 3.5 MB).'
    );
  } else {
    const fd = new FormData();
    fd.append('file', file);
    if (hintCategory) fd.append('hintCategory', hintCategory);
    if (weddingDate) fd.append('weddingDate', weddingDate);
    if (existingAgreedAmount) fd.append('existingAgreedAmount', String(existingAgreedAmount));
    if (existingDepositPaid) fd.append('existingDepositPaid', String(existingDepositPaid));
    res = await fetch('/api/scan-contract', {
      method: 'POST',
      body: fd,
    });
  }

  const rawText = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(rawText);
  } catch {
    if (res.status === 413 || /request entity too large/i.test(rawText)) {
      throw new Error(
        'Contract file exceeded the server upload size limit. Please try again or use a smaller PDF.'
      );
    }
    throw new Error(rawText.slice(0, 160) || `Contract scan failed (HTTP ${res.status}).`);
  }

  if (!res.ok || !json?.extracted) {
    throw new Error(json?.error || `Could not scan contract (HTTP ${res.status}).`);
  }

  return json;
}
