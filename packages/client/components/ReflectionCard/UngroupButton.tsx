import {CallSplit} from '~/ui/icons'
import {cn} from '../../ui/cn'
import type {PlainButtonProps} from '../PlainButton/PlainButton'
import ReflectionCardButton from './ReflectionCardButton'

type Props = {
  showUngroupButton?: boolean
  label?: string
} & PlainButtonProps

const UngroupButton = (props: Props) => {
  const {showUngroupButton, label = 'Ungroup all', ...rest} = props
  return (
    <ReflectionCardButton
      className={cn(
        'absolute bottom-1 left-1 bg-surface-group-card hover:bg-surface-hover',
        !showUngroupButton && 'invisible'
      )}
      data-card-action
      aria-label={label}
      title={label}
      {...rest}
    >
      <CallSplit className='h-5 w-5' />
    </ReflectionCardButton>
  )
}

export default UngroupButton
