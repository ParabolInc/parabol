import {useRef} from 'react'
import useSetSupportThreadSeenMutation from '../../../mutations/useSetSupportThreadSeenMutation'
import useVisibleDwell from '../pane/useVisibleDwell'

interface SupportThreadSeenState {
  id: string
  unreadCount: number
  newestOtherMessageId: string | null
}

const useMarkSupportThreadSeen = ({
  id,
  unreadCount,
  newestOtherMessageId
}: SupportThreadSeenState) => {
  const [execute] = useSetSupportThreadSeenMutation()
  const sentMessageIdsRef = useRef<ReadonlySet<string>>(new Set())
  const unseenMessageId = unreadCount > 0 ? newestOtherMessageId : null
  useVisibleDwell(unseenMessageId ?? '', () => {
    if (!unseenMessageId || sentMessageIdsRef.current.has(unseenMessageId)) return
    sentMessageIdsRef.current = new Set([...sentMessageIdsRef.current, unseenMessageId])
    execute({variables: {threadId: id, messageId: unseenMessageId}})
  })
}

export default useMarkSupportThreadSeen
