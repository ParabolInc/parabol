import {Close} from '../../ui/icons'
import DemoPokerCard from './DemoPokerCard'

interface Props {
  label: string
  color: string
  transform: string
  onRemove: (() => void) | undefined
}

// The fan shows only a strip down each card's left side, so its X sits under the corner value
const PokerEditableCard = ({label, color, transform, onRemove}: Props) => (
  <div
    className='absolute h-[175px] w-[125px] transition-transform duration-300 ease-[cubic-bezier(0,0,.2,1)] motion-reduce:transition-none'
    style={{transform}}
  >
    <DemoPokerCard label={label} color={color} />
    {onRemove && (
      <button
        type='button'
        aria-label={`Remove the ${label} card`}
        onClick={onRemove}
        className='absolute top-9 left-1.5 flex size-6 cursor-pointer items-center justify-center rounded-md border-0 bg-white/85 p-0 text-slate-700 hover:bg-white'
      >
        <Close className='text-base' />
      </button>
    )}
  </div>
)

export default PokerEditableCard
