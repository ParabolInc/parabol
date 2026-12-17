import graphql from 'babel-plugin-relay/macro'
import {useState} from 'react'
import {useFragment} from 'react-relay'
import type {PokerAddCard_scale$key} from '../../__generated__/PokerAddCard_scale.graphql'
import {Add} from '../../ui/icons'
import PokerNewCardForm from './PokerNewCardForm'

interface Props {
  scaleRef: PokerAddCard_scale$key
  transform: string
}

const PokerAddCard = ({scaleRef, transform}: Props) => {
  const scale = useFragment(
    graphql`
      fragment PokerAddCard_scale on TemplateScale {
        ...PokerNewCardForm_scale
      }
    `,
    scaleRef
  )
  const [isAdding, setIsAdding] = useState(false)
  return (
    <div
      className='absolute h-[175px] w-[125px] transition-transform duration-300 ease-[cubic-bezier(0,0,.2,1)] motion-reduce:transition-none'
      style={{transform}}
    >
      {isAdding ? (
        <PokerNewCardForm scaleRef={scale} onClose={() => setIsAdding(false)} />
      ) : (
        <button
          type='button'
          onClick={() => setIsAdding(true)}
          className='flex size-full cursor-pointer flex-col items-center gap-1 rounded-md border-2 border-hairline-strong border-dashed bg-surface-card p-0 pt-6 font-semibold text-accent text-sm leading-5 hover:border-accent'
        >
          <Add className='text-2xl' />
          Add card
        </button>
      )}
    </div>
  )
}

export default PokerAddCard
