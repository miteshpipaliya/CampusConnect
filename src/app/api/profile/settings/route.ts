import { NextRequest, NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { z } from 'zod';
import { db } from '@/lib/server/services';
import { guard } from '@/lib/server/guard';
import { syncStreamUser } from '@/lib/server/stream-user';
import { session, errorResponse, safeHeaders } from '@/lib/server/session';
import { campusFields, campusSchema } from '@/lib/server/campus-profile';
import { isPrivateAccount } from '@/lib/core/privacy-rules';
import {
  bvmMailbox,
  initialCampusDetails,
  departmentCode,
  coursesFor,
  validateCourses,
  relationshipStatuses,
  relationshipVisibilities,
} from '@/lib/student-email';
export const runtime = 'nodejs';
const base = z
  .object({
    name: z.string().trim().min(2).max(70),
    bio: z.string().trim().max(150),
    website: z.union([
      z.literal(''),
      z
        .string()
        .trim()
        .url()
        .max(200)
        .refine((value) => /^https:\/\//i.test(value)),
    ]),
    privacy: z.enum(['campus', 'private']),
  })
  .strict();
// Preserve older installed clients that send only relationship preferences.
const schema = z.union([
  base.extend({ campus: campusSchema }),
  base.extend({
    relationshipStatus: z.union([z.literal(''), z.enum(relationshipStatuses)]),
    relationshipVisibility: z.enum(relationshipVisibilities),
  }),
]);
export async function GET(request: NextRequest) {
  const user = await session(request);
  if (!user) return errorResponse(401, 'Sign in required');
  try {
    const doc = await db().collection('users').doc(user.uid).get();
    if (!doc.exists) return errorResponse(404, 'Profile not found');
    const d = doc.data()!;
    const box = bvmMailbox(user.email),
      initial = initialCampusDetails(user.email);
    const degree =
      d.degree === 'MTech' && coursesFor('MTech', box?.code).length
        ? 'MTech'
        : d.degree === 'BTech' || box || d.branch
          ? 'BTech'
          : '';
    const courses = coursesFor(degree, box?.code);
    const branch =
      courses.find((v) => v === d.branch) ??
      courses.find((v) => departmentCode(v) === departmentCode(String(d.branch || ''))) ??
      (box ? courses[0] : '') ??
      '';
    const campus = {
      ...initial,
      degree,
      branch,
      division: d.division ?? '',
      admissionYear: box?.year ?? d.admissionYear ?? null,
      academicVisibility: d.academicVisibility ?? 'me',
      relationshipStatus: d.relationshipStatus ?? '',
      relationshipVisibility: d.relationshipVisibility ?? 'me',
    };
    return NextResponse.json(
      {
        profile: {
          handle: d.handle,
          name: d.name ?? '',
          bio: d.bio ?? '',
          website: d.website ?? '',
          branch: d.branch ?? '',
          division: d.division ?? '',
          relationshipStatus: campus.relationshipStatus,
          relationshipVisibility: campus.relationshipVisibility,
          campus,
          mailboxCode: box?.code ?? null,
          privacy: isPrivateAccount(d) ? 'private' : 'campus',
          avatarMediaId: d.avatarMediaId ?? null,
        },
      },
      { headers: safeHeaders },
    );
  } catch {
    return errorResponse(503, 'Settings unavailable');
  }
}
export async function PATCH(request: NextRequest) {
  const checked = await guard(request, {
    write: true,
    schema,
    invalidMessage: 'Invalid profile settings',
    rateLimit: { key: 'settings:{uid}', limit: 20, windowSec: 3600 },
  });
  if (!checked.ok) return checked.response;
  const parsed = schema.safeParse(checked.input);
  if (!parsed.success) return errorResponse(400, 'Invalid profile settings');
  try {
    const ref = db().collection('users').doc(checked.user.uid);
    const { name, bio, website, privacy } = parsed.data;
    const campus = 'campus' in parsed.data ? parsed.data.campus : null;
    if (campus && !validateCourses(campus, checked.user.email))
      return errorResponse(400, 'Choose a valid programme and entry year for this email.');
    const fields = campus ? campusFields(campus, checked.user.email) : parsed.data;
    await ref.update({
      name,
      bio,
      website,
      privacy,
      ...fields,
      isPrivate: parsed.data.privacy === 'private',
      'settings.isPrivate': parsed.data.privacy === 'private',
      updatedAt: FieldValue.serverTimestamp(),
    });
    const result = await syncStreamUser(checked.user.uid).catch(() => ({ synced: false }));
    return NextResponse.json({ ok: true, streamSynced: result.synced }, { headers: safeHeaders });
  } catch {
    return errorResponse(503, 'Unable to save profile settings');
  }
}
