import {Check} from '../../../../ui/icons'
import type {CheckInCardKind} from './checkInCardKinds'

// what someone gets ready before their turn stays face down until it starts
const IcebreakerReadyFooter = ({
  kind,
  hasResponse
}: {
  kind: CheckInCardKind
  hasResponse: boolean
}) => (
  <span className='flex items-center gap-1'>
    <Check className='text-jade-600 text-sm' />
    {kind !== 'question' && hasResponse
      ? 'Ready. It stays face down until your turn.'
      : 'Ready when you are.'}
  </span>
)

export default IcebreakerReadyFooter
