export interface SelectedHistoryItem {
  kind: 'notification' | 'meeting'
  id: string
}

const getSelectedHistoryItem = (searchStr: string): SelectedHistoryItem | null => {
  const searchParams = new URLSearchParams(searchStr)
  const notificationId = searchParams.get('notification')
  if (notificationId) return {kind: 'notification', id: notificationId}
  const meetingId = searchParams.get('meeting')
  if (meetingId) return {kind: 'meeting', id: meetingId}
  return null
}

export default getSelectedHistoryItem
