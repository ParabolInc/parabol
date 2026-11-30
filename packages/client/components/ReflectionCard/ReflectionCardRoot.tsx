import {forwardRef} from 'react'
import {cn} from '../../ui/cn'

interface Props extends React.HTMLAttributes<HTMLDivElement> {
  showDragHintAnimation?: boolean
}

const ReflectionCardRoot = forwardRef<HTMLDivElement, Props>(
  ({showDragHintAnimation, className, ...rest}, ref) => {
    return (
      <div
        ref={ref}
        data-reflection-card
        className={cn(
          'relative block w-74 max-w-full rounded-card bg-surface-card shadow-[var(--shadow-card)] transition-shadow',
          'data-embedded:rounded-none data-embedded:bg-transparent data-embedded:shadow-none',
          // Error and placeholder text are too dim on surface-group-card in dark
          'dark:data-embedded:[--color-fg-error:var(--color-tomato-200)] dark:data-embedded:[--color-fg-muted:var(--color-fg-secondary)]',
          showDragHintAnimation && 'animate-drag-hint',
          className
        )}
        {...rest}
      />
    )
  }
)

export default ReflectionCardRoot
