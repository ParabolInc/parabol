import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {PollTurnout_meeting$key} from '~/__generated__/PollTurnout_meeting.graphql'
import type {PollTurnout_poll$key} from '~/__generated__/PollTurnout_poll.graphql'
import {cn} from '~/ui/cn'
import {Tooltip} from '~/ui/Tooltip/Tooltip'
import {TooltipContent} from '~/ui/Tooltip/TooltipContent'
import {TooltipTrigger} from '~/ui/Tooltip/TooltipTrigger'
import Avatar from '../Avatar/Avatar'

const MAX_SHOWN_MEMBERS = 8

interface Props {
  pollRef: PollTurnout_poll$key
  meetingRef: PollTurnout_meeting$key | null
}

const PollTurnout = (props: Props) => {
  const {pollRef, meetingRef} = props
  const poll = useFragment(
    graphql`
      fragment PollTurnout_poll on Poll {
        voters {
          id
        }
      }
    `,
    pollRef
  )
  const meeting = useFragment(
    graphql`
      fragment PollTurnout_meeting on NewMeeting {
        meetingMembers {
          id
          user {
            id
            picture
            preferredName
          }
        }
      }
    `,
    meetingRef
  )
  const voterIds = new Set(poll.voters.map(({id}) => id))
  const members = meeting?.meetingMembers ?? []
  const voterCount = voterIds.size
  const turnoutText = meeting ? `${voterCount} of ${members.length} voted` : `${voterCount} voted`
  return (
    <>
      {members.length > 0 && (
        <span className='inline-flex items-center' aria-hidden>
          {members.slice(0, MAX_SHOWN_MEMBERS).map(({id, user}) => (
            <Tooltip key={id}>
              <TooltipTrigger asChild>
                <span className='-ml-0.75 flex first:ml-0'>
                  <Avatar
                    picture={user.picture}
                    alt={user.preferredName}
                    className={cn(
                      'size-5 ring-2 ring-surface-card transition-[opacity,transform] duration-200 ease-out motion-reduce:transition-none',
                      voterIds.has(user.id) ? 'scale-100 opacity-100' : 'scale-[.88] opacity-45'
                    )}
                  />
                </span>
              </TooltipTrigger>
              <TooltipContent>{user.preferredName}</TooltipContent>
            </Tooltip>
          ))}
          {members.length > MAX_SHOWN_MEMBERS && (
            <span className='ml-1 font-semibold'>{`+${members.length - MAX_SHOWN_MEMBERS}`}</span>
          )}
        </span>
      )}
      <span className='flex-1 whitespace-nowrap font-semibold text-fg-primary'>{turnoutText}</span>
    </>
  )
}

export default PollTurnout
