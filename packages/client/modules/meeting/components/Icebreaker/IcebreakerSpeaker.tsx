import {RecordVoiceOver} from '../../../../ui/icons'
import IcebreakerBubbleComposer from './IcebreakerBubbleComposer'
import IcebreakerSpeechBubble from './IcebreakerSpeechBubble'

interface Props {
  meetingId: string
  isViewerSpeaking: boolean
  lineText: string | null
  preferredName: string
  picture: string
}

const IcebreakerSpeaker = ({
  meetingId,
  isViewerSpeaking,
  lineText,
  preferredName,
  picture
}: Props) => {
  if (isViewerSpeaking) {
    return (
      <div className='flex w-full flex-col items-center gap-3'>
        <p className='m-0 flex items-center gap-2 rounded-md bg-surface-well px-3 py-2 font-semibold text-fg-primary text-sm'>
          <RecordVoiceOver className='text-fg-secondary text-lg' />
          You have the floor. Answer out loud.
        </p>
        <IcebreakerBubbleComposer
          meetingId={meetingId}
          savedWords={lineText ?? ''}
          picture={picture}
          preferredName={preferredName}
          placeholder='Type it too, for anyone without sound'
          maxLength={500}
          sentNote='Everyone sees this'
        />
      </div>
    )
  }
  return (
    <div className='flex w-full flex-col items-center gap-2'>
      <p className='m-0 text-fg-secondary text-sm'>{`${preferredName} has the floor`}</p>
      {lineText && (
        <IcebreakerSpeechBubble picture={picture} preferredName={preferredName} words={lineText} />
      )}
    </div>
  )
}

export default IcebreakerSpeaker
