export const topics = [
  ['bvm', 'Campus life'],
  ['bvmclubs', 'Clubs & societies'],
  ['bvmtech', 'Coding & robotics'],
  ['bvmstudy', 'Study groups'],
  ['bvmsports', 'Sports'],
  ['bvmarts', 'Arts & culture'],
  ['bvmcareers', 'Placements & internships'],
  ['bvmfest', 'Campus events'],
] as const;
export function campusTopic(slug: string | null) {
  return topics.find(([tag]) => tag === slug);
}
