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
  /** once the viewer's turn has started, what they send shows for everyone right away */
  isTurnStarted: boolean
  onSent: () => void
}

const IcebreakerReadyBody = (props: Props) => {
  const {meetingId, kind, questionText, spectrumPicture, spectrumEnds, viewerTurn, savedNotes} =
    props
  const {isTurnStarted, onSent} = props
  const sentNote = isTurnStarted ? 'Everyone sees this' : 'Everyone sees it on your turn'
  if (kind === 'picture') {
    return (
      <IcebreakerPicturePicker
        key={questionText}
        meetingId={meetingId}
        savedGif={viewerTurn.gif}
        savedCaption={viewerTurn.responseText ?? ''}
        picture={viewerTurn.picture}
        preferredName={viewerTurn.preferredName}
        sentNote={sentNote}
        onSent={onSent}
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
          sentNote={sentNote}
          onSent={onSent}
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
