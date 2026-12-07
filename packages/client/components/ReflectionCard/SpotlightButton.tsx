import {Search} from '~/ui/icons'
import {cn} from '../../ui/cn'
import type {PlainButtonProps} from '../PlainButton/PlainButton'
import ReflectionCardButton from './ReflectionCardButton'

type Props = {
  showSpotlight?: boolean
} & PlainButtonProps

const SpotlightButton = (props: Props) => {
  const {showSpotlight, ...rest} = props
  return (
    <ReflectionCardButton
      className={cn(
        'absolute right-1 bottom-1 bg-surface-group-card hover:bg-surface-hover',
        !showSpotlight && 'invisible'
      )}
      data-card-action
      aria-label='Find similar reflections'
      title='Find similar'
      {...rest}
    >
      <Search className='h-5 w-5' />
    </ReflectionCardButton>
  )
}

export default SpotlightButton
