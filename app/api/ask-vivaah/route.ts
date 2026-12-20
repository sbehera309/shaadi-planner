import { NextRequest, NextResponse } from 'next/server';
import {
  generateLocalCopilotReply,
  VivaahCopilotContext,
} from '@/lib/newFeaturesUtils';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const question: string = typeof body?.question === 'string' ? body.question.trim() : '';
    const context: VivaahCopilotContext = body?.context || {
      coupleName: 'Our Wedding',
      weddingDate: '',
      city: '',
      isReadOnly: false,
      guestCount: 0,
      attendingHeadcount: 0,
      pendingRsvpCount: 0,
      eventTitles: [],
      confirmedVendors: [],
      upcomingDeadlines: [],
    };

    if (!question) {
      return NextResponse.json({ error: 'Please enter a question.' }, { status: 400 });
    }

    // Strict server-side privacy guard: strip any financial numbers if isReadOnly
    const safeContext: VivaahCopilotContext = context.isReadOnly
      ? {
          ...context,
          totalBudget: undefined,
          totalCommitted: undefined,
          totalPaid: undefined,
        }
      : context;

    const systemPrompt = [
      'You are Vivaah Copilot, an expert Desi-American wedding planning assistant.',
      'Be warm, concise, practical, and use bullet points when helpful.',
      'Never invent vendor prices or personal details not present in the provided wedding context.',
      safeContext.isReadOnly
        ? 'CRITICAL PRIVACY RULE: This user has View-Only access. Do NOT discuss or speculate on budgets, costs, prices, deposits, or payments.'
        : 'You may answer budget what-if math, negotiation email drafts, timeline checks, and day-of logistics.',
      `LIVE WEDDING CONTEXT:\n${JSON.stringify(safeContext, null, 2)}`,
    ].join('\n\n');

    // Engine 1: Direct Gemini 2.5 Flash via GEMINI_API_KEY
    const geminiKey = process.env.GEMINI_API_KEY;
    if (geminiKey) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
            geminiKey
          )}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemPrompt }] },
              contents: [{ role: 'user', parts: [{ text: question }] }],
              generationConfig: { temperature: 0.4, maxOutputTokens: 700 },
            }),
          }
        );
        if (res.ok) {
          const data = await res.json();
          const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (text) {
            return NextResponse.json({ reply: text, engine: 'gemini-2.5-flash' });
          }
        }
      } catch {
        // Fall through to gateway or local intelligence engine
      }
    }

    // Engine 2: Vercel AI Gateway (AI_GATEWAY_API_KEY or VERCEL_OIDC_TOKEN)
    const gatewayToken = process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN;
    if (gatewayToken) {
      try {
        const res = await fetch('https://ai-gateway.vercel.sh/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${gatewayToken}`,
          },
          body: JSON.stringify({
            model: 'google/gemini-2.5-flash',
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: question },
            ],
            temperature: 0.4,
            max_tokens: 700,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          const text = data?.choices?.[0]?.message?.content;
          if (text) {
            return NextResponse.json({ reply: text, engine: 'ai-gateway' });
          }
        }
      } catch {
        // Fall through to local intelligence engine
      }
    }

    // Engine 3: Deterministic Built-in Local Planning Intelligence (zero-key fallback)
    const localReply = generateLocalCopilotReply(question, safeContext);
    return NextResponse.json({ reply: localReply, engine: 'vivaah-local' });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to process your question.' },
      { status: 500 }
    );
  }
}
