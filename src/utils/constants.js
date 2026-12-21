export const DEPARTMENTS = ['Input Coordination', 'News Desk', 'Editing', 'Broadcasting', 'Field Reporting']
export const INPUT_DEPT = 'Input Coordination'
export const DESK_DEPT = 'News Desk'
export const EDIT_DEPT = 'Editing'
export const BROADCAST_DEPT = 'Broadcasting' // NCR team
export const DESK_TEAM = [DESK_DEPT, EDIT_DEPT]
export const HOME = { chairman: '/chairman', manager: '/manager', employee: '/employee' }

export const SOURCES = ['WhatsApp', 'Field Reporter', 'DTS', 'Others']
export const NEWS_TYPES = ['Regular', 'Entertainment', 'Prime Time', 'Low Priority', 'Breaking News']

// New workflow destinations
export const DEST = {
  RECEIVED: 'Received',
  PRODUCTION: 'In Production',
  NCR: 'NCR',
  BROADCASTED: 'Broadcasted',
  NOT_SELECTED: 'Not Selected',
}

// Event types written to a story's events array (new workflow)
export const EVENT = {
  RECEIVED: 'received',
  FORWARDED: 'forwarded',
  NOT_SELECTED: 'not_selected',
  TEXT_CLAIMED: 'text_claimed',
  TEXT_READY: 'text_ready',
  VIDEO_CLAIMED: 'video_claimed',
  EDITED: 'edited',
  SENT_TO_NCR: 'sent_to_ncr',
  BROADCASTED: 'broadcasted',
}

// Destinations from the old approval workflow. Stories in these still display, but nothing can change them.
export const LEGACY_DESTS = [
  'Input Review', 'News Desk', 'Desk Work', 'Output Approval',
  'Output Revision', 'Broadcast Queue', 'On Air Prep', 'Rejected',
]