import type {PendingMessageAction} from './getPendingMessageCopy'
import SupportComposerHint from './SupportComposerHint'
import SupportPendingMessageStatus from './SupportPendingMessageStatus'
import type {HeldSupportSendState} from './useHeldSupportSend'

interface Props {
  heldSend: HeldSupportSendState
  hint: string | null
}

const SupportHeldSendStatus = ({heldSend, hint}: Props) => {
  const {isHolding, statusText, actions, retry, postWithout, discard} = heldSend
  const onAction = (action: PendingMessageAction) => {
    if (action === 'Try again') retry()
    else if (action === 'Post without it') postWithout()
    else discard()
  }
  const isFailed = actions.length > 0
  return (
    <>
      <SupportComposerHint hint={isFailed ? null : isHolding ? statusText : hint} />
      {isFailed && (
        <SupportPendingMessageStatus
          statusText={statusText}
          actions={actions}
          onAction={onAction}
        />
      )}
    </>
  )
}

export default SupportHeldSendStatus
