import {forwardRef} from 'react'
import {cn} from '../../ui/cn'

interface Props extends React.HTMLAttributes<HTMLDivElement> {
  /** On its own or in a group, the card is the same color */
  hasGroupCardColor?: boolean
  showDragHintAnimation?: boolean
}

const ReflectionCardRoot = forwardRef<HTMLDivElement, Props>(
  ({hasGroupCardColor, showDragHintAnimation, className, ...rest}, ref) => {
    return (
      <div
        ref={ref}
        data-reflection-card
        className={cn(
          'relative block w-74 max-w-full rounded-card bg-surface-card shadow-[var(--shadow-card)] transition-shadow',
          // Error and placeholder text are too dim on surface-group-card in dark
          hasGroupCardColor &&
            'bg-surface-group-card dark:[--color-fg-error:var(--color-tomato-200)] dark:[--color-fg-muted:var(--color-fg-secondary)]',
          'data-embedded:rounded-none data-embedded:bg-transparent data-embedded:shadow-none',
          showDragHintAnimation && 'animate-drag-hint',
          className
        )}
        {...rest}
      />
    )
  }
)

export default ReflectionCardRoot
