import getSelectedWhatsNewEntryId from '../getSelectedWhatsNewEntryId'

export interface SelectedHistoryItem {
  kind: 'notification' | 'meeting' | 'whatsNew'
  id: string
}

const getSelectedHistoryItem = (searchStr: string): SelectedHistoryItem | null => {
  const searchParams = new URLSearchParams(searchStr)
  const notificationId = searchParams.get('notification')
  if (notificationId) return {kind: 'notification', id: notificationId}
  const meetingId = searchParams.get('meeting')
  if (meetingId) return {kind: 'meeting', id: meetingId}
  const whatsNewEntryId = getSelectedWhatsNewEntryId(searchStr)
  if (whatsNewEntryId) return {kind: 'whatsNew', id: whatsNewEntryId}
  return null
}

export default getSelectedHistoryItem
