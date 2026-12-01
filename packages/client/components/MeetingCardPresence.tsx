import {AnimatePresence} from 'motion/react'
import type {AvatarListUser_user$key} from '~/__generated__/AvatarListUser_user.graphql'
import type {MeetingTypeEnum} from '~/__generated__/MeetingCard_meeting.graphql'
import useOverflowAvatars from '../hooks/useOverflowAvatars'
import AvatarListUser from './AvatarListUser'
import MeetingCardYourTurn from './MeetingCardYourTurn'
import OverflowAvatar from './OverflowAvatar'

interface Props {
  users: ReadonlyArray<{readonly id: string} & AvatarListUser_user$key>
  isViewerTurn: boolean
  meetingId: string
  meetingName: string
  meetingType: MeetingTypeEnum
}

const AVATAR_SIZE = 28
const AVATAR_STRIDE = 20
const MAX_AVATARS = 4

const MeetingCardPresence = (props: Props) => {
  const {users, isViewerTurn, meetingId, meetingName, meetingType} = props
  const avatars = useOverflowAvatars(users, MAX_AVATARS)
  if (avatars.length === 0 && !isViewerTurn) return null
  return (
    <div className='flex min-h-8 items-center gap-2 text-fg-secondary text-xs'>
      {avatars.length > 0 && (
        <div
          className='-ml-0.5 relative flex h-8 shrink-0 items-center'
          style={{width: AVATAR_SIZE + (avatars.length - 1) * AVATAR_STRIDE}}
        >
          <AnimatePresence initial={false}>
            {avatars.map((child, idx) => {
              const {id: userId} = child
              if ('overflowCount' in child) {
                const {overflowCount, displayIdx} = child
                return (
                  <OverflowAvatar
                    key={userId}
                    offset={AVATAR_STRIDE * displayIdx}
                    overflowCount={overflowCount}
                    width={AVATAR_SIZE}
                  />
                )
              }
              return (
                <AvatarListUser
                  key={userId}
                  user={child}
                  offset={AVATAR_STRIDE * idx}
                  className='h-7 w-7'
                />
              )
            })}
          </AnimatePresence>
        </div>
      )}
      {isViewerTurn ? (
        <MeetingCardYourTurn
          meetingId={meetingId}
          meetingName={meetingName}
          meetingType={meetingType}
        />
      ) : (
        <span>{`${users.length} here now`}</span>
      )}
    </div>
  )
}

export default MeetingCardPresence
