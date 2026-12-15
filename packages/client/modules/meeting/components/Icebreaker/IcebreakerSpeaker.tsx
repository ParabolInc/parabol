import type {NewMeetingCheckInGreeting_checkInGreeting$key} from '../../../../__generated__/NewMeetingCheckInGreeting_checkInGreeting.graphql'
import type {NewMeetingCheckInGreeting_user$key} from '../../../../__generated__/NewMeetingCheckInGreeting_user.graphql'
import Avatar from '../../../../components/Avatar/Avatar'
import {RecordVoiceOver} from '../../../../ui/icons'
import NewMeetingCheckInGreeting from '../NewMeetingCheckInGreeting'
import IcebreakerLineInput from './IcebreakerLineInput'

interface Props {
  meetingId: string
  isViewerSpeaking: boolean
  lineText: string | null
  picture: string
  preferredName: string
  checkInGreetingRef: NewMeetingCheckInGreeting_checkInGreeting$key
  userRef: NewMeetingCheckInGreeting_user$key
}

const IcebreakerSpeaker = (props: Props) => {
  const {
    meetingId,
    isViewerSpeaking,
    lineText,
    picture,
    preferredName,
    checkInGreetingRef,
    userRef
  } = props
  const greeting = (
    <NewMeetingCheckInGreeting
      checkInGreetingRef={checkInGreetingRef}
      userRef={userRef}
      className='text-xl'
    />
  )
  if (isViewerSpeaking) {
    return (
      <div className='flex flex-col items-center gap-3'>
        <div className='flex flex-wrap items-center justify-center gap-x-3 gap-y-1'>
          <Avatar picture={picture} alt={preferredName} className='h-10 w-10' />
          {greeting}
          <span className='rounded-full bg-grape-700 px-2 py-0.5 font-semibold text-white text-xs'>
            Your turn
          </span>
        </div>
        <p className='m-0 flex items-center gap-2 rounded-md bg-surface-well px-3 py-2 font-semibold text-fg-primary text-sm'>
          <RecordVoiceOver className='text-fg-secondary text-lg' />
          You have the floor. Answer out loud.
        </p>
        <IcebreakerLineInput
          meetingId={meetingId}
          field='text'
          label='A line for anyone without sound (optional)'
          savedWords={lineText ?? ''}
          maxLength={500}
          className='max-w-[26rem]'
        />
      </div>
    )
  }
  return (
    <div className='flex flex-col items-center gap-2'>
      <Avatar
        picture={picture}
        alt={preferredName}
        className='h-28 sidebar-left:h-36 sidebar-left:w-36 w-28'
      />
      {greeting}
      <p className='m-0 text-fg-secondary text-sm'>{`${preferredName} has the floor`}</p>
      {lineText && (
        <p className='m-0 max-w-[26rem] text-center text-base text-fg-primary italic'>{`“${lineText}”`}</p>
      )}
    </div>
  )
}

export default IcebreakerSpeaker
