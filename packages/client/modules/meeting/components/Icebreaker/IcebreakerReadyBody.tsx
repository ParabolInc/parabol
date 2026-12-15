import type {CheckInTurn} from './CheckInTurn'
import type {CheckInCardKind} from './checkInCardKinds'
import IcebreakerNotesInput from './IcebreakerNotesInput'
import IcebreakerPicturePicker from './IcebreakerPicturePicker'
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
      <IcebreakerPicturePicker
        key={questionText}
        meetingId={meetingId}
        savedGif={viewerTurn.gif}
        savedCaption={viewerTurn.responseText ?? ''}
      />
    )
  }
  const ends = toSpectrumEnds(spectrumEnds)
  if (kind === 'spectrum' && spectrumPicture && ends) {
    return (
      <div className='flex flex-col gap-2'>
        <p className='m-0 text-fg-secondary text-sm'>Drag your pin to your spot</p>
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
