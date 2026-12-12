import {Tooltip} from '../../ui/Tooltip/Tooltip'
import {TooltipContent} from '../../ui/Tooltip/TooltipContent'
import {TooltipTrigger} from '../../ui/Tooltip/TooltipTrigger'
import absoluteDate from '../../utils/date/absoluteDate'

interface Props {
  editedAt: string | null
}

const SupportMessageEditedLabel = ({editedAt}: Props) => {
  if (!editedAt) return null
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          tabIndex={0}
          className='cursor-help rounded-xs focus-visible:outline-2 focus-visible:outline-accent-strong'
        >
          {' · Edited'}
        </span>
      </TooltipTrigger>
      <TooltipContent side='bottom'>{absoluteDate(editedAt)}</TooltipContent>
    </Tooltip>
  )
}

export default SupportMessageEditedLabel
