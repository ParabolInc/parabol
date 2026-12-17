import {cn} from '../../ui/cn'
import type {DemoPerson} from './demoSampleData'

interface Props {
  // a teammate's cursor wears their colour and name, as the meeting labels other people's drags
  person?: DemoPerson
  className?: string
}

const DemoCursor = ({person, className}: Props) => (
  <span className={cn('pointer-events-none absolute z-30', className)}>
    <svg
      viewBox='0 0 16 22'
      aria-hidden
      className='block h-[22px] w-4 drop-shadow-[0_1px_1px_rgba(0,0,0,0.35)]'
    >
      <path
        d='M1.5 1.5v16l4-3.9 2.6 6.1 2.6-1.1-2.6-6h5.6z'
        className={
          person ? cn(person.cursorColor, 'stroke-white') : 'fill-fg-primary stroke-surface-card'
        }
        strokeWidth='1.3'
        strokeLinejoin='round'
      />
    </svg>
    {person && (
      <span
        className={cn(
          '-mt-1 ml-3 block w-max rounded px-1.5 font-semibold text-white text-xs leading-[18px]',
          person.color
        )}
      >
        {person.name}
      </span>
    )}
  </span>
)

export default DemoCursor
