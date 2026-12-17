import PassSVG from '../../../../static/images/icons/no_entry.svg'
import {PokerCards} from '../../types/constEnums'
import getPokerCardBackground from '../../utils/getPokerCardBackground'

interface Props {
  label: string
  color: string
}

const TemplateHoverPokerCard = (props: Props) => {
  const {label, color} = props
  return (
    <span
      className='flex h-8 min-w-6 shrink-0 items-center justify-center rounded-[2px] px-1 font-semibold text-white text-xs leading-none [text-shadow:0px_1px_1px_rgba(0,0,0,0.1)]'
      style={{background: getPokerCardBackground(color)}}
    >
      {label === PokerCards.PASS_CARD ? (
        <img className='block size-3' src={PassSVG} alt='Pass' />
      ) : (
        label
      )}
    </span>
  )
}

export default TemplateHoverPokerCard
