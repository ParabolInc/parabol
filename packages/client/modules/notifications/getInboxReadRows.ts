import type {InboxSections} from './getInboxSections'
import type {InboxNotification} from './useInboxNotifications'
import type {InboxWhatsNewEntry} from './whatsNew/useInboxWhatsNew'

export type InboxReadRow =
  | {kind: 'notification'; row: InboxNotification}
  | {kind: 'whatsNew'; row: InboxWhatsNewEntry}

const getCreatedTime = ({row}: InboxReadRow) => new Date(row.createdAt).getTime()

const getInboxReadRows = ({read, readWhatsNew}: InboxSections): readonly InboxReadRow[] => {
  const entryRows: InboxReadRow[] = readWhatsNew
    .map((row) => ({kind: 'whatsNew' as const, row}))
    .sort((firstRow, secondRow) => getCreatedTime(secondRow) - getCreatedTime(firstRow))
  const readRows: InboxReadRow[] = []
  for (const notification of read) {
    const notificationRow = {kind: 'notification' as const, row: notification}
    while (entryRows[0] && getCreatedTime(entryRows[0]) > getCreatedTime(notificationRow)) {
      readRows.push(entryRows.shift()!)
    }
    readRows.push(notificationRow)
  }
  return [...readRows, ...entryRows]
}

export default getInboxReadRows
