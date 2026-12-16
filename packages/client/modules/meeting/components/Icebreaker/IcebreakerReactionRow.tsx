import {useRef} from 'react'
import useAtmosphere from '../../../../hooks/useAtmosphere'
import useSendCheckInReactionMutation from '../../../../mutations/useSendCheckInReactionMutation'
import {Button} from '../../../../ui/Button/Button'
import {QUICK_REACTIONS} from './checkInReactions'
import IcebreakerMoreReactions from './IcebreakerMoreReactions'

const MIN_GAP_MS = 200

interface Props {
  meetingId: string
}

// sits just above the meeting's bottom bar, the way a video call puts its reactions
const IcebreakerReactionRow = ({meetingId}: Props) => {
  const atmosphere = useAtmosphere()
  const [sendReaction] = useSendCheckInReactionMutation()
  const lastSentAtRef = useRef(0)
  const send = (reactji: string, originX: number) => {
    const now = Date.now()
    if (now - lastSentAtRef.current < MIN_GAP_MS) return
    lastSentAtRef.current = now
    atmosphere.eventEmitter.emit('checkInReaction', {reactji, senderName: 'You', originX})
    sendReaction({variables: {meetingId, reactji}})
  }
  return (
    <div
      role='group'
      aria-label='Send a reaction'
      className='-translate-x-1/2 absolute bottom-2 single-reflection-column:bottom-[76px] left-1/2 z-10 flex gap-1 rounded-xl border border-hairline bg-surface-raised p-1 shadow-lg'
    >
      {QUICK_REACTIONS.map(({reactji, emoji, label}) => (
        <Button
          key={reactji}
          variant='flat'
          shape='icon'
          aria-label={label}
          onClick={(e) => {
            const {left, width} = e.currentTarget.getBoundingClientRect()
            send(reactji, left + width / 2)
          }}
          // a sent reaction isn't a choice that stays made, so a click or tap leaves no fill behind
          className='h-11 w-11 rounded-md font-sans text-2xl focus:bg-transparent focus-visible:bg-surface-hover'
        >
          {emoji}
        </Button>
      ))}
      <IcebreakerMoreReactions onPick={send} />
    </div>
  )
}

export default IcebreakerReactionRow
