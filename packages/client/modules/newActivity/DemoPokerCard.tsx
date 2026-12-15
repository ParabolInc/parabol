import PassSVG from '../../../../static/images/icons/no_entry.svg'
import logoMarkWhite from '../../styles/theme/images/brand/mark-white.svg'
import {PokerCards} from '../../types/constEnums'
import {cn} from '../../ui/cn'
import getPokerCardBackground from '../../utils/getPokerCardBackground'

interface Props {
  label: string
  color: string
  isFaceDown?: boolean
  className?: string
}

// production's card face without the deck's physics: its color, a corner value at each end and the mark
const DemoPokerCard = ({label, color, isFaceDown, className}: Props) => {
  const cornerValue =
    label === PokerCards.PASS_CARD ? (
      <img className='block size-3.5' src={PassSVG} alt='Pass' />
    ) : (
      label
    )
  return (
    <div
      className={cn(
        'relative flex h-20 w-14 shrink-0 select-none items-center justify-center rounded-md shadow-sm',
        isFaceDown && 'bg-slate-600',
        className
      )}
      style={isFaceDown ? undefined : {background: getPokerCardBackground(color)}}
    >
      {!isFaceDown && (
        <>
          <span className='absolute top-0.5 left-1.5 font-semibold text-sm text-white [text-shadow:0px_1px_1px_rgba(0,0,0,0.05)]'>
            {cornerValue}
          </span>
          <span className='absolute right-1.5 bottom-0.5 font-semibold text-sm text-white [text-shadow:0px_1px_1px_rgba(0,0,0,0.05)]'>
            {cornerValue}
          </span>
        </>
      )}
      <img className='w-7 opacity-50' src={logoMarkWhite} alt='' draggable={false} />
    </div>
  )
}

export default DemoPokerCard
