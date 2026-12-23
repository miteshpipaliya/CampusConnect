import { z } from 'zod';
import {
  bvmMailbox,
  relationshipStatuses,
  relationshipVisibilities,
  type CampusDetails,
} from '@/lib/student-email';

export const campusSchema = z
  .object({
    degree: z.enum(['', 'BTech', 'MTech']),
    branch: z.string().trim().max(80),
    division: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9-]{0,8}$/),
    admissionYear: z
      .number()
      .int()
      .min(1948)
      .max(new Date().getUTCFullYear() + 1)
      .nullable(),
    academicVisibility: z.enum(relationshipVisibilities),
    relationshipStatus: z.union([z.literal(''), z.enum(relationshipStatuses)]),
    relationshipVisibility: z.enum(relationshipVisibilities),
  })
  .strict();

// Only the server computes search fields and the year encoded in a verified address.
export function campusFields(details: CampusDetails, email: string) {
  const box = bvmMailbox(email);
  return {
    ...details,
    admissionYear: box?.year ?? details.admissionYear,
    branchKey: details.branch.toLowerCase(),
    divisionKey: details.division.toLowerCase(),
  };
}
