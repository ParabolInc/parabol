import type {CSSProperties, ReactNode} from 'react'
import PassSVG from '../../../../static/images/icons/no_entry.svg'
import logoMarkWhite from '../../styles/theme/images/brand/mark-white.svg'
import {PokerCards} from '../../types/constEnums'
import {cn} from '../../ui/cn'
import getPokerCardBackground from '../../utils/getPokerCardBackground'

interface Props {
  label: string
  color: string
  style?: CSSProperties
  topCorner?: ReactNode
}

const cornerClassName =
  'absolute font-semibold text-[20px] text-white [text-shadow:0px_1px_1px_rgba(0,0,0,0.05)]'

const DemoPokerCard = ({label, color, style, topCorner}: Props) => {
  const cornerValue =
    label === PokerCards.PASS_CARD ? (
      <img className='mt-1 block size-[18px]' src={PassSVG} alt='' />
    ) : (
      label
    )
  return (
    <div
      className='absolute flex h-[175px] w-[125px] select-none justify-center rounded-md transition-transform duration-300 ease-[cubic-bezier(0,0,.2,1)] motion-reduce:transition-none'
      style={{background: getPokerCardBackground(color), ...style}}
    >
      <span className={cn(cornerClassName, 'top-1 left-2')}>{topCorner ?? cornerValue}</span>
      <span className={cn(cornerClassName, 'right-2 bottom-1')}>{cornerValue}</span>
      <img
        className='pointer-events-none min-w-[64px] max-w-[96px] opacity-50'
        src={logoMarkWhite}
        alt=''
        draggable={false}
      />
    </div>
  )
}

export default DemoPokerCard
