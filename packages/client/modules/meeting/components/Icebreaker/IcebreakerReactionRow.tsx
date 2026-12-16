import {type MouseEvent, useRef} from 'react'
import type {CheckInReactionEnum} from '../../../../__generated__/useSendCheckInReactionMutation.graphql'
import useAtmosphere from '../../../../hooks/useAtmosphere'
import useSendCheckInReactionMutation from '../../../../mutations/useSendCheckInReactionMutation'
import {Button} from '../../../../ui/Button/Button'
import {CHECK_IN_REACTIONS} from './checkInReactions'

const MIN_GAP_MS = 200

interface Props {
  meetingId: string
}

// sits just above the meeting's bottom bar, the way a video call puts its reactions
const IcebreakerReactionRow = ({meetingId}: Props) => {
  const atmosphere = useAtmosphere()
  const [sendReaction] = useSendCheckInReactionMutation()
  const lastSentAtRef = useRef(0)
  const send = (reaction: CheckInReactionEnum, e: MouseEvent<HTMLButtonElement>) => {
    const now = Date.now()
    if (now - lastSentAtRef.current < MIN_GAP_MS) return
    lastSentAtRef.current = now
    const {left, width} = e.currentTarget.getBoundingClientRect()
    atmosphere.eventEmitter.emit('checkInReaction', {
      reaction,
      senderName: 'You',
      originX: left + width / 2
    })
    sendReaction({variables: {meetingId, reaction}})
  }
  return (
    <div
      role='group'
      aria-label='Send a reaction'
      className='-translate-x-1/2 absolute bottom-2 single-reflection-column:bottom-[76px] left-1/2 z-10 flex gap-1 rounded-xl border border-hairline bg-surface-raised p-1 shadow-lg'
    >
      {CHECK_IN_REACTIONS.map(({reaction, emoji, label}) => (
        <Button
          key={reaction}
          variant='flat'
          shape='icon'
          aria-label={label}
          onClick={(e) => send(reaction, e)}
          className='h-11 w-11 rounded-md font-sans text-2xl'
        >
          {emoji}
        </Button>
      ))}
    </div>
  )
}

export default IcebreakerReactionRow
