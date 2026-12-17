import {Close as CloseIcon} from '~/ui/icons'
import {Button} from '../../../ui/Button/Button'
import {cn} from '../../../ui/cn'
import {Tooltip} from '../../../ui/Tooltip/Tooltip'
import {TooltipContent} from '../../../ui/Tooltip/TooltipContent'
import {TooltipTrigger} from '../../../ui/Tooltip/TooltipTrigger'

interface Props {
  isFinishing: boolean
  onCancel: () => void
}

export const FileBlockUploadCancel = ({isFinishing, onCancel}: Props) => (
  <Tooltip>
    <TooltipTrigger asChild>
      <Button
        shape='icon'
        aria-label='Cancel upload'
        aria-disabled={isFinishing || undefined}
        onClick={isFinishing ? undefined : onCancel}
        className={cn(
          'p-1 text-fg-secondary',
          isFinishing ? 'cursor-default opacity-50' : 'hover:bg-surface-hover hover:text-fg-primary'
        )}
      >
        <CloseIcon className='pointer-events-none size-5' />
      </Button>
    </TooltipTrigger>
    <TooltipContent side='bottom'>
      {isFinishing ? 'Almost stored, so it can’t be canceled now' : 'Cancel upload'}
    </TooltipContent>
  </Tooltip>
)
