import TypedText from '../../../../components/TypedText'
import {RecordVoiceOver} from '../../../../ui/icons'

interface Props {
  isViewerSpeaking: boolean
  shortAnswer: string | null
  preferredName: string
}

// the speaker answers out loud; a short answer they wrote in Your answer shows here while they tell the rest
const IcebreakerSpeaker = ({isViewerSpeaking, shortAnswer, preferredName}: Props) => (
  <div className='flex w-full flex-col items-center gap-3 py-2'>
    {isViewerSpeaking ? (
      <p className='m-0 flex items-center gap-2 rounded-md bg-surface-well px-3 py-2 font-semibold text-fg-primary text-sm'>
        <RecordVoiceOver className='text-fg-secondary text-lg' />
        You have the floor. Answer out loud.
      </p>
    ) : (
      !shortAnswer && (
        <p className='m-0 text-fg-secondary text-sm'>{`${preferredName} has the floor`}</p>
      )
    )}
    {shortAnswer && (
      <p className='m-0 max-w-[28rem] text-center text-fg-primary text-xl leading-8'>
        <TypedText text={`“${shortAnswer}”`} />
      </p>
    )}
  </div>
)

export default IcebreakerSpeaker
