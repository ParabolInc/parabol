import type {Editor} from '@tiptap/core'
import {useEffect, useMemo, useRef, useState, useSyncExternalStore} from 'react'
import useAtmosphere from '../../hooks/useAtmosphere'
import useEventCallback from '../../hooks/useEventCallback'
import getPendingMessageCopy from './getPendingMessageCopy'
import holdSupportSend, {type HeldSupportSend, type HeldSupportSendHandle} from './holdSupportSend'
import useFadedAttachments from './useFadedAttachments'
import usePendingMessageAttachments from './usePendingMessageAttachments'

const NO_HELD_DRAFT = {contentJSON: {type: 'doc'}, localSrcs: []}
const subscribeToNothing = () => () => {}
const getNoDraft = () => null

const useHeldSupportSend = (
  editor: Editor | null,
  onHoldingChange?: (isHolding: boolean) => void
) => {
  const atmosphere = useAtmosphere()
  const heldSendRef = useRef<HeldSupportSendHandle | null>(null)
  const [heldSend, setHeldSend] = useState<HeldSupportSendHandle | null>(null)
  const heldDraft = useSyncExternalStore(
    heldSend?.subscribe ?? subscribeToNothing,
    heldSend?.getDraft ?? getNoDraft
  )
  const hold = useEventCallback((send: HeldSupportSend) => {
    if (!editor || editor.isDestroyed || heldSendRef.current?.getDraft()) return
    const nextHeldSend = holdSupportSend(atmosphere, editor, send)
    heldSendRef.current = nextHeldSend
    setHeldSend(nextHeldSend)
  })
  const retry = useEventCallback(() => heldSendRef.current?.retry())
  const postWithout = useEventCallback(() => heldSendRef.current?.postWithout())
  const discard = useEventCallback(() => {
    if (heldSendRef.current?.getDraft()?.isSending) return
    heldSendRef.current?.discard()
    editor?.commands.focus()
  })
  const cancel = useEventCallback(() => heldSendRef.current?.cancel())
  const reportHolding = useEventCallback((isHolding: boolean) => onHoldingChange?.(isHolding))
  const isHolding = !!heldDraft
  useEffect(() => {
    if (!isHolding) return
    reportHolding(true)
    return () => reportHolding(false)
  }, [isHolding])
  useEffect(() => () => heldSendRef.current?.detach(), [])
  const {failedSrcs, ...attachments} = usePendingMessageAttachments(heldDraft ?? NO_HELD_DRAFT)
  const heldContent = useMemo(() => JSON.stringify(heldDraft?.contentJSON), [heldDraft])
  useFadedAttachments(isHolding ? editor : null, failedSrcs, heldContent)
  const status = !heldDraft
    ? null
    : failedSrcs.length > 0
      ? 'failed'
      : heldDraft.isSending
        ? 'sending'
        : 'waiting'
  const {statusText, actions} = status
    ? getPendingMessageCopy({
        status,
        isBehindEarlierMessage: false,
        isNewThread: true,
        ...attachments
      })
    : {statusText: null, actions: []}
  return {isHolding, statusText, actions, hold, retry, postWithout, discard, cancel}
}

export type HeldSupportSendState = ReturnType<typeof useHeldSupportSend>

export default useHeldSupportSend
