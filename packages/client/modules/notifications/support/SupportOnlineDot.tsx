import {cn} from '../../../ui/cn'

interface Props {
  label?: string
  className?: string
}

const SupportOnlineDot = ({label, className}: Props) => (
  <span
    role={label ? 'img' : undefined}
    aria-label={label}
    aria-hidden={label ? undefined : 'true'}
    className={cn(
      'inline-block size-2.5 shrink-0 rounded-full bg-grass-700 ring-2 ring-surface-card',
      className
    )}
  />
)

export default SupportOnlineDot
