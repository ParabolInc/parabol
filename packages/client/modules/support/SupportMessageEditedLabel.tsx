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
        <span className='cursor-pointer'>{' · Edited'}</span>
      </TooltipTrigger>
      <TooltipContent side='bottom'>{absoluteDate(editedAt)}</TooltipContent>
    </Tooltip>
  )
}

export default SupportMessageEditedLabel
