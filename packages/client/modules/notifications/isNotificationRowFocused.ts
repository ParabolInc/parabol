import getNotificationRowElementId from './getNotificationRowElementId'

const isNotificationRowFocused = (notificationIds: readonly string[]) => {
  const focusedElementId = document.activeElement?.id
  return notificationIds.some((id) => getNotificationRowElementId(id) === focusedElementId)
}

export default isNotificationRowFocused
