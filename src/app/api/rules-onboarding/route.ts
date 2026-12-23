import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/server/services';
import { session, sameOrigin, errorResponse, safeHeaders } from '@/lib/server/session';
import { advanceRules, rulesStatus, RULES_VERSION, type RulesState } from '@/lib/core/rules-onboarding';
export const runtime = 'nodejs';
const schema = z.object({
  action: z.enum(['start', 'finish', 'complete']),
  step: z.number().int().min(0).max(5),
  attempt: z.string().uuid(),
});
export async function GET(req: NextRequest) {
  const user = await session(req);
  if (!user) return errorResponse(401, 'Sign in required');
  try {
    const d = await db().collection('users').doc(user.uid).get();
    return NextResponse.json(rulesStatus(d.data()), { headers: safeHeaders });
  } catch {
    return errorResponse(503, 'Onboarding service unavailable');
  }
}
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return errorResponse(403, 'Untrusted request origin');
  const user = await session(req);
  if (!user) return errorResponse(401, 'Sign in required');
  if (!req.headers.get('content-type')?.includes('application/json'))
    return errorResponse(400, 'Invalid request');
  try {
    const body = await req.text();
    if (body.length > 1024) return errorResponse(400, 'Invalid request');
    const p = schema.safeParse(JSON.parse(body));
    if (!p.success) return errorResponse(400, 'Invalid onboarding action');
    const result = await db().runTransaction(async (tx) => {
      const ref = db().collection('users').doc(user.uid),
        doc = await tx.get(ref);
      const data = doc.data();
      if (!doc.exists) throw Error('Account unavailable');
      const status = rulesStatus(data);
      if (!status.required) return status;
      const stored = data?.rulesOnboarding as RulesState | undefined;
      const state: RulesState =
        stored?.version === RULES_VERSION ? stored : { version: RULES_VERSION, next: 0 };
      const next = advanceRules(state, p.data.action, p.data.step, p.data.attempt, Date.now());
      if (next !== state) tx.update(ref, { rulesOnboarding: next });
      return rulesStatus({ rulesOnboarding: next });
    });
    return NextResponse.json(result, { headers: safeHeaders });
  } catch (e) {
    if (e instanceof SyntaxError) return errorResponse(400, 'Invalid JSON');
    const known = [
      'Invalid onboarding state',
      'Finish all recordings first',
      'Recording sequence changed. Reload to resume.',
      'Playback session changed. Restart this recording.',
      'Recording has not finished yet',
    ];
    if (e instanceof Error && known.includes(e.message)) return errorResponse(409, e.message);
    return errorResponse(503, 'Onboarding service unavailable. Please retry.');
  }
}
