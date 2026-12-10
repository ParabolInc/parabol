import {useState} from 'react'
import useFocusRescue from '../../../hooks/useFocusRescue'
import {Button} from '../../../ui/Button/Button'
import useRequestPageAccessFromNotification from '../useRequestPageAccessFromNotification'
import PageAccessRequestNoteForm from './PageAccessRequestNoteForm'
import paneActionButtonClassName from './paneActionButtonClassName'

interface Props {
  notificationId: string
  pageId: string
}

const PageMentionRequestAccess = ({notificationId, pageId}: Props) => {
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [sendRequest, sending] = useRequestPageAccessFromNotification(notificationId, pageId)
  const requestAccessButtonRef = useFocusRescue<HTMLButtonElement>(isFormOpen)
  if (isFormOpen) {
    return (
      <PageAccessRequestNoteForm
        submitting={sending}
        onSend={sendRequest}
        onCancel={() => setIsFormOpen(false)}
      />
    )
  }
  return (
    <Button
      ref={requestAccessButtonRef}
      variant='dialogPrimary'
      size='md'
      className={paneActionButtonClassName}
      onClick={() => setIsFormOpen(true)}
    >
      Request access
    </Button>
  )
}

export default PageMentionRequestAccess
