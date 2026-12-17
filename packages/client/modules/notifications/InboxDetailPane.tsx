import type {SupportStartOrg} from '../../hooks/useSupportStartOrgs'
import type {CommentAttachmentsConfig} from '../../tiptap/extensions/attachments/getCommentAttachmentExtensions'
import type {NotificationBurst} from './groupNotificationBursts'
import NotificationDetailPaneRoot from './pane/NotificationDetailPaneRoot'
import NotificationPaneNotFound from './pane/NotificationPaneNotFound'
import type {InboxSelection} from './support/getInboxSelection'
import NEW_SUPPORT_THREAD_ID from './support/NEW_SUPPORT_THREAD_ID'
import SupportNewThreadPane from './support/SupportNewThreadPane'
import SupportThreadPaneRoot from './support/SupportThreadPaneRoot'
import WhatsNewPaneRoot from './whatsNew/WhatsNewPaneRoot'

interface Props {
  selection: InboxSelection
  selectedBurst: NotificationBurst | null
  leftTeamNotificationIds: ReadonlySet<string>
  startOrgs: SupportStartOrg[]
  viewerId: string
  highestTier: CommentAttachmentsConfig['highestTier']
}

const InboxDetailPane = (props: Props) => {
  const {selection, selectedBurst, leftTeamNotificationIds, startOrgs, viewerId, highestTier} =
    props
  const {notificationId, whatsNewEntryId, supportThreadId} = selection
  if (notificationId) {
    if (leftTeamNotificationIds.has(notificationId)) {
      return <NotificationPaneNotFound key={notificationId} />
    }
    return (
      <NotificationDetailPaneRoot
        key={notificationId}
        notificationId={notificationId}
        burst={selectedBurst}
      />
    )
  }
  if (whatsNewEntryId) {
    return <WhatsNewPaneRoot key={whatsNewEntryId} whatsNewEntryId={whatsNewEntryId} />
  }
  if (supportThreadId === NEW_SUPPORT_THREAD_ID) {
    return startOrgs.length > 0 ? (
      <SupportNewThreadPane
        key={supportThreadId}
        startOrgs={startOrgs}
        viewerId={viewerId}
        highestTier={highestTier}
      />
    ) : (
      <NotificationPaneNotFound key={supportThreadId} message='That conversation was not found.' />
    )
  }
  if (supportThreadId) {
    return <SupportThreadPaneRoot key={supportThreadId} supportThreadId={supportThreadId} />
  }
  return null
}

export default InboxDetailPane
