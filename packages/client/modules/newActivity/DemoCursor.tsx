import {cn} from '../../ui/cn'

interface Props {
  className?: string
}

const DemoCursor = ({className}: Props) => (
  <svg
    viewBox='0 0 16 22'
    aria-hidden
    className={cn(
      'pointer-events-none absolute z-30 h-[22px] w-4 drop-shadow-[0_1px_1px_rgba(0,0,0,0.35)]',
      className
    )}
  >
    <path
      d='M1.5 1.5v16l4-3.9 2.6 6.1 2.6-1.1-2.6-6h5.6z'
      className='fill-fg-primary stroke-surface-card'
      strokeWidth='1.3'
      strokeLinejoin='round'
    />
  </svg>
)

export default DemoCursor
