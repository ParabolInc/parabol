import type {CheckInTurn} from './CheckInTurn'
import type {CheckInCardKind} from './checkInCardKinds'
import IcebreakerGifPicker from './IcebreakerGifPicker'
import IcebreakerLineInput from './IcebreakerLineInput'
import IcebreakerNotesInput from './IcebreakerNotesInput'
import IcebreakerSpectrumAnswer from './IcebreakerSpectrumAnswer'
import {type SpectrumEndWords, toSpectrumEnds} from './SpectrumEndWords'
import type {SpectrumPicture} from './spectrumScenes'

interface Props {
  meetingId: string
  kind: CheckInCardKind
  questionText: string
  spectrumPicture: SpectrumPicture | null
  spectrumEnds: readonly SpectrumEndWords[] | null
  viewerTurn: CheckInTurn
  savedNotes: string
}

const IcebreakerReadyBody = (props: Props) => {
  const {meetingId, kind, questionText, spectrumPicture, spectrumEnds, viewerTurn, savedNotes} =
    props
  if (kind === 'picture') {
    return (
      <div key={questionText} className='flex flex-col gap-3'>
        <p className='m-0 font-semibold text-fg-primary text-sm'>Find a picture</p>
        <IcebreakerGifPicker meetingId={meetingId} savedGif={viewerTurn.gif} size='panel' />
        <IcebreakerLineInput
          meetingId={meetingId}
          field='text'
          label='In your words (optional)'
          savedWords={viewerTurn.responseText ?? ''}
          maxLength={500}
        />
      </div>
    )
  }
  const ends = toSpectrumEnds(spectrumEnds)
  if (kind === 'spectrum' && spectrumPicture && ends) {
    return (
      <div className='flex flex-col gap-2'>
        <p className='m-0 font-semibold text-fg-primary text-sm'>Drag your pin to your spot</p>
        <IcebreakerSpectrumAnswer
          key={questionText}
          meetingId={meetingId}
          picture={spectrumPicture}
          ends={ends}
          viewerTurn={viewerTurn}
          fadedMarkers={[]}
        />
      </div>
    )
  }
  return (
    <>
      <p className='m-0 text-fg-secondary text-sm'>
        Nothing to get ready. You’ll answer out loud on your stage.
      </p>
      <IcebreakerNotesInput key={questionText} meetingId={meetingId} savedNotes={savedNotes} />
    </>
  )
}

export default IcebreakerReadyBody
