import type {CheckInTurn} from './CheckInTurn'
import type {SpectrumEnds} from './SpectrumEndWords'
import type {SpectrumMarker} from './SpectrumMarker'
import SpectrumPicture from './SpectrumPicture'
import type {SpectrumPicture as SpectrumPictureName} from './spectrumScenes'
import useCheckInSpectrumPosition from './useCheckInSpectrumPosition'

interface Props {
  meetingId: string
  picture: SpectrumPictureName
  ends: SpectrumEnds
  viewerTurn: CheckInTurn
  fadedMarkers: SpectrumMarker[]
}

const IcebreakerSpectrumAnswer = (props: Props) => {
  const {meetingId, picture, ends, viewerTurn, fadedMarkers} = props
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
    <SpectrumPicture
      picture={picture}
      ends={ends}
      markers={[...fadedMarkers, viewerMarker]}
      viewerId={userId}
      onPick={pickPosition}
    />
  )
}

export default IcebreakerSpectrumAnswer
