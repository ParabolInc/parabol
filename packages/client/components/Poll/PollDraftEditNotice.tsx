import {Button} from '../../ui/Button/Button'

interface Props {
  isSubmitting: boolean
  onCancel: () => void
}

const PollDraftEditNotice = (props: Props) => {
  const {isSubmitting, onCancel} = props
  return (
    <div className='flex items-center gap-2 text-fg-secondary text-xs leading-4'>
      <span className='min-w-0 flex-1'>Starting this replaces your poll and any votes on it</span>
      <Button
        variant='flat'
        size='sm'
        disabled={isSubmitting}
        onClick={onCancel}
        className='h-8 md:h-7'
      >
        Cancel edit
      </Button>
    </div>
  )
}

export default PollDraftEditNotice
