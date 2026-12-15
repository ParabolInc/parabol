import {RecordVoiceOver} from '../../../../ui/icons'
import IcebreakerLineInput from './IcebreakerLineInput'

interface Props {
  meetingId: string
  isViewerSpeaking: boolean
  lineText: string | null
  preferredName: string
}

const IcebreakerSpeaker = ({meetingId, isViewerSpeaking, lineText, preferredName}: Props) => {
  if (isViewerSpeaking) {
    return (
      <div className='flex w-full flex-col items-center gap-3'>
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
      <p className='m-0 text-fg-secondary text-sm'>{`${preferredName} has the floor`}</p>
      {lineText && (
        <p className='m-0 max-w-[26rem] text-center text-base text-fg-primary italic'>{`“${lineText}”`}</p>
      )}
    </div>
  )
}

export default IcebreakerSpeaker
