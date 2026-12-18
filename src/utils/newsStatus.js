export const STAGES = ['Received','Assigned','In progress','Awaiting approval','Broadcast queue','Broadcast']

const BY_DESTINATION = {
  'Input Review': ['Awaiting input review', 'amber'],
  'Rejected': ['Rejected', 'gray'],
  'News Desk': ['Awaiting desk assignment', 'amber'],
  'Desk Work': ['With desk team', 'green'],
  'Output Approval': ['Awaiting output approval', 'amber'],
  'Output Revision': ['Revision requested', 'red'],
  'Broadcast Queue': ['Approved for broadcast', 'green'],
}

export function statusOf(n) {
  const hit = BY_DESTINATION[n.destination]
  if (hit) return { label: hit[0], tone: hit[1] }
  const tone = n.stage === 3 ? 'red' : n.stage === 5 ? 'dark' : 'gray'
  return { label: STAGES[n.stage], tone }
}