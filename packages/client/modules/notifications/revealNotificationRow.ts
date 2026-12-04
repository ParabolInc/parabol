import getNotificationRowElementId from './getNotificationRowElementId'

const revealNotificationRow = (notificationId: string, {shouldFocus}: {shouldFocus: boolean}) => {
  const row = document.getElementById(getNotificationRowElementId(notificationId))
  if (!row) return
  if (shouldFocus) row.focus({preventScroll: true})
  row.scrollIntoView({block: 'nearest'})
}

export default revealNotificationRow
