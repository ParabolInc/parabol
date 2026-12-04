export const INBOX_FIRST = 500
const INBOX_WINDOW_DAYS = 30

export const getInboxReadAfter = (now: Date) =>
  new Date(now.getFullYear(), now.getMonth(), now.getDate() - INBOX_WINDOW_DAYS).toISOString()
