export const proposedCodes = {
  cp: 'Computer',
  el: 'Electrical',
  ec: 'Electronics & Communication',
  it: 'Information Technology',
  me: 'Mechanical',
  cl: 'Civil',
  ee: 'Electronics',
  pr: 'Production',
} as const;
export type BranchCode = keyof typeof proposedCodes;
export const relationshipStatuses = [
  'Single',
  'In Relationship',
  'Engaged',
  'Married',
  'Situationship',
] as const;
export const relationshipVisibilities = ['campus', 'followers', 'me'] as const;
export function isAllowedEmail(value: string): boolean {
  const email = value.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email);
}

/** Historical BVM mailbox convention. No directory or enrolment check is implied. */
export function bvmMailbox(value: string, year = new Date().getUTCFullYear()) {
  const match = /^(\d{2})(cp|el|ec|it|me|cl|ee|pr)\d{3,8}@bvmengineering\.ac\.in$/.exec(
    value.trim().toLowerCase(),
  );
  if (!match) return null;
  const admission = 2000 + Number(match[1]),
    code = match[2] as BranchCode;
  return admission >= 2020 && admission <= year + 1
    ? { year: admission, code, branch: proposedCodes[code] }
    : null;
}
export const degreeCourses = {
  BTech: [
    'Civil Engineering',
    'Computer Engineering',
    'Electrical Engineering',
    'Electronics Engineering',
    'Mechanical Engineering',
    'Production Engineering',
    'Information Technology',
    'Electronics & Communication Engineering',
  ],
  MTech: [
    'Environmental Engineering',
    'Construction Engineering and Management',
    'Structural Engineering',
    'Transportation Engineering',
    'Computer Engineering (Software Engineering)',
    'Electrical Engineering',
    'Machine Design',
    'Infrastructure Engineering and Technology',
    'Automation and Robotics',
  ],
} as const;

export type Degree = keyof typeof degreeCourses | '';
export type Visibility = (typeof relationshipVisibilities)[number];
export type CampusDetails = {
  degree: Degree;
  branch: string;
  division: string;
  admissionYear: number | null;
  academicVisibility: Visibility;
  relationshipStatus: (typeof relationshipStatuses)[number] | '';
  relationshipVisibility: Visibility;
};

// Keep the original department mapping for the BVM email convention. An M.Tech
// course may use the department code of the corresponding B.Tech programme.
const departments: Record<string, BranchCode> = {
  'Environmental Engineering': 'cl',
  'Construction Engineering and Management': 'cl',
  'Structural Engineering': 'cl',
  'Transportation Engineering': 'cl',
  'Infrastructure Engineering and Technology': 'cl',
  'Computer Engineering (Software Engineering)': 'cp',
  'Machine Design': 'me',
  'Automation and Robotics': 'me',
};
export function departmentCode(course: string): BranchCode | undefined {
  const name = course.trim().toLowerCase().replace(' and communication', ' & communication');
  return (
    (Object.keys(proposedCodes) as BranchCode[]).find((key) => {
      const branch = proposedCodes[key].toLowerCase();
      return name === branch || name === branch + ' engineering' || name === key;
    }) ?? (Object.hasOwn(departments, course) ? departments[course] : undefined)
  );
}
export function coursesFor(degree: Degree, code?: BranchCode): string[] {
  const courses: readonly string[] = degree ? degreeCourses[degree] : [];
  return courses.filter((course) => !code || departmentCode(course) === code);
}
export function initialCampusDetails(email: string): CampusDetails {
  const box = bvmMailbox(email);
  return {
    degree: box ? 'BTech' : '',
    branch: box ? (coursesFor('BTech', box.code)[0] ?? '') : '',
    division: '',
    admissionYear: box?.year ?? null,
    academicVisibility: 'me',
    relationshipStatus: '',
    relationshipVisibility: 'me',
  };
}
export function validateCourses(details: CampusDetails, email: string): boolean {
  const box = bvmMailbox(email);
  if (box && details.admissionYear !== box.year) return false;
  if (!details.degree) return !box && !details.branch && !details.division;
  return coursesFor(details.degree, box?.code).includes(details.branch);
}
export function visibleTo(visibility: unknown, self: boolean, following: boolean) {
  return self || visibility === 'campus' || (following && visibility === 'followers');
}
