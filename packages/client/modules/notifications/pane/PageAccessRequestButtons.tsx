import {Button} from '../../../ui/Button/Button'
import {cn} from '../../../ui/cn'
import useAnswerPageAccessRequest from '../useAnswerPageAccessRequest'
import paneActionButtonClassName from './paneActionButtonClassName'

interface Props {
  pageId: string
  requesterId: string
}

const PageAccessRequestButtons = ({pageId, requesterId}: Props) => {
  const [answer, submitting] = useAnswerPageAccessRequest(pageId, requesterId)
  return (
    <>
      <Button
        variant='outline'
        size='md'
        className={paneActionButtonClassName}
        aria-disabled={submitting}
        onClick={() => answer('editor')}
      >
        Grant edit instead
      </Button>
      <Button
        variant='ghost'
        size='md'
        className={cn('text-fg-primary', paneActionButtonClassName)}
        aria-disabled={submitting}
        onClick={() => answer(null)}
      >
        Deny
      </Button>
    </>
  )
}

export default PageAccessRequestButtons
