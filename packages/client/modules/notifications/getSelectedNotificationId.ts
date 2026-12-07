const getSelectedNotificationId = (searchStr: string) =>
  new URLSearchParams(searchStr).get('notification') || null

export default getSelectedNotificationId
