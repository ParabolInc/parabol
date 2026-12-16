import {RecordVoiceOver, VisibilityOff} from '../../../../ui/icons'
import type {CheckInTurn} from './CheckInTurn'
import type {CheckInCardKind} from './checkInCardKinds'
import IcebreakerDrawerNote from './IcebreakerDrawerNote'
import IcebreakerPicturePicker from './IcebreakerPicturePicker'
import IcebreakerSpectrumAnswer from './IcebreakerSpectrumAnswer'
import IcebreakerWordsField from './IcebreakerWordsField'
import {type SpectrumEndWords, toSpectrumEnds} from './SpectrumEndWords'
import type {SpectrumPicture} from './spectrumScenes'

const SHORT_ANSWER_MAX_LENGTH = 280
// a spectrum's words ride above the pin, so they stay short enough to fit there on a phone
const SPECTRUM_WORDS_MAX_LENGTH = 60

interface Props {
  meetingId: string
  kind: CheckInCardKind
  questionText: string
  spectrumPicture: SpectrumPicture | null
  spectrumEnds: readonly SpectrumEndWords[] | null
  viewerTurn: CheckInTurn
  /** once the viewer's own turn has started, what they send shows on the stage right away */
  isTurnStarted: boolean
  onSent: () => void
}

// Your answer is where every answer is written; the stage only shows it
const IcebreakerReadyBody = (props: Props) => {
  const {meetingId, kind, questionText, spectrumPicture, spectrumEnds, viewerTurn} = props
  const {isTurnStarted, onSent} = props
  const savedWords = viewerTurn.responseText ?? ''
  const hiddenUntilTurnNote = !isTurnStarted && (
    <IcebreakerDrawerNote icon={<VisibilityOff />} title='Everyone sees this on your turn'>
      Until then it stays hidden, so the stage won’t show it yet.
    </IcebreakerDrawerNote>
  )
  if (kind === 'picture') {
    return (
      <div key={questionText} className='flex flex-col gap-3'>
        {hiddenUntilTurnNote}
        <IcebreakerPicturePicker
          meetingId={meetingId}
          savedGif={viewerTurn.gif}
          savedCaption={savedWords}
          onSent={onSent}
        />
      </div>
    )
  }
  const ends = toSpectrumEnds(spectrumEnds)
  if (kind === 'spectrum' && spectrumPicture && ends) {
    return (
      <div key={questionText} className='flex flex-col gap-3'>
        {hiddenUntilTurnNote}
        <p className='m-0 text-fg-secondary text-sm'>Drag your pin to your spot</p>
        <IcebreakerSpectrumAnswer
          meetingId={meetingId}
          picture={spectrumPicture}
          ends={ends}
          viewerTurn={viewerTurn}
          fadedMarkers={[]}
        />
        <IcebreakerWordsField
          meetingId={meetingId}
          savedWords={savedWords}
          placeholder='Why there?'
          maxLength={SPECTRUM_WORDS_MAX_LENGTH}
          onSent={onSent}
        />
      </div>
    )
  }
  return (
    <div key={questionText} className='flex flex-col gap-3'>
      <IcebreakerDrawerNote
        icon={<RecordVoiceOver />}
        title='You’ll answer this out loud on your turn'
      >
        Add a short answer here too, if you like. It shows on your stage while you tell the rest.
      </IcebreakerDrawerNote>
      <IcebreakerWordsField
        meetingId={meetingId}
        savedWords={savedWords}
        placeholder='A short answer'
        maxLength={SHORT_ANSWER_MAX_LENGTH}
        onSent={onSent}
      />
    </div>
  )
}

export default IcebreakerReadyBody
