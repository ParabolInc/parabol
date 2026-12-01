import {cn} from '../../ui/cn'
import {RETRO_TOPIC_LABEL} from '../../utils/constants'
import titleWrapClass from './titleWrapClass'

const PENDING_TITLE_LABEL = 'Naming this group…'

interface Props {
  isExpanded: boolean
  isPending: boolean
  title: string
  typedTitle: string
}

const ReflectionGroupTitleText = (props: Props) => {
  const {isExpanded, isPending, title, typedTitle} = props
  const clampClass = !isExpanded && 'line-clamp-3'
  if (isPending && !typedTitle) {
    return (
      <span
        className={cn(
          'inline-block animate-gradient-sweep bg-[length:200%_100%] bg-clip-text text-transparent motion-reduce:animate-none motion-reduce:bg-none',
          isExpanded
            ? 'bg-[linear-gradient(90deg,rgb(255_255_255/0.6)_40%,white_50%,rgb(255_255_255/0.6)_60%)] motion-reduce:text-white/60'
            : 'bg-[linear-gradient(90deg,var(--color-fg-muted)_40%,var(--color-fg-primary)_50%,var(--color-fg-muted)_60%)] motion-reduce:text-fg-muted'
        )}
      >
        {PENDING_TITLE_LABEL}
      </span>
    )
  }
  if (!typedTitle && !title) {
    return (
      <span className={cn('block', clampClass, isExpanded ? 'text-white/60' : 'text-fg-muted')}>
        {RETRO_TOPIC_LABEL}
      </span>
    )
  }
  // The finished title sits under the typed one, so the group takes its final height once, not per keystroke
  return (
    <span className='grid'>
      <span aria-hidden className={cn('invisible [grid-area:1/1]', clampClass)}>
        <span className={titleWrapClass}>{isPending ? '' : title}</span>
      </span>
      <span className={cn('[grid-area:1/1]', clampClass)}>
        <span className={titleWrapClass}>{typedTitle}</span>
      </span>
    </span>
  )
}

export default ReflectionGroupTitleText
