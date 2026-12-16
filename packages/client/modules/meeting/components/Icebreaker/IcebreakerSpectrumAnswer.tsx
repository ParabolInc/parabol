import type {CheckInTurn} from './CheckInTurn'
import IcebreakerBubbleComposer from './IcebreakerBubbleComposer'
import type {SpectrumEnds} from './SpectrumEndWords'
import type {SpectrumMarker} from './SpectrumMarker'
import SpectrumPicture from './SpectrumPicture'
import type {SpectrumPicture as SpectrumPictureName} from './spectrumScenes'
import useCheckInSpectrumPosition from './useCheckInSpectrumPosition'

// a spectrum's words ride above the pin, so they stay short enough to fit there on a phone
const SPECTRUM_WORDS_MAX_LENGTH = 60

interface Props {
  meetingId: string
  picture: SpectrumPictureName
  ends: SpectrumEnds
  viewerTurn: CheckInTurn
  fadedMarkers: SpectrumMarker[]
  sentNote?: string
  onSent?: () => void
}

const IcebreakerSpectrumAnswer = (props: Props) => {
  const {meetingId, picture, ends, viewerTurn, fadedMarkers, sentNote, onSent} = props
  const {userId, preferredName, picture: avatar, responseText} = viewerTurn
  const [position, pickPosition] = useCheckInSpectrumPosition(
    meetingId,
    viewerTurn.spectrumPosition
  )
  const viewerMarker = {
    userId,
    preferredName,
    picture: avatar,
    position: position ?? 0.5,
    isFaint: position === null,
    words: responseText
  }
  return (
    <div className='flex w-full flex-col gap-3'>
      <SpectrumPicture
        picture={picture}
        ends={ends}
        markers={[...fadedMarkers, viewerMarker]}
        viewerId={userId}
        onPick={pickPosition}
      />
      <IcebreakerBubbleComposer
        meetingId={meetingId}
        savedWords={responseText ?? ''}
        picture={avatar}
        preferredName={preferredName}
        placeholder='Why there?'
        maxLength={SPECTRUM_WORDS_MAX_LENGTH}
        sentNote={sentNote}
        showSentWords={false}
        onSent={onSent}
      />
    </div>
  )
}

export default IcebreakerSpectrumAnswer
