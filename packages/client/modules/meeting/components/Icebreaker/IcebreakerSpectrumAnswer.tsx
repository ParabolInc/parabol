import type {IcebreakerTurn} from './IcebreakerTurn'
import type {SpectrumEnds} from './SpectrumEndWords'
import type {SpectrumMarker} from './SpectrumMarker'
import SpectrumPicture from './SpectrumPicture'
import type {SpectrumPicture as SpectrumPictureName} from './spectrumScenes'
import useIcebreakerSpectrumPosition from './useIcebreakerSpectrumPosition'

interface Props {
  meetingId: string
  roundId: string
  picture: SpectrumPictureName
  ends: SpectrumEnds
  viewerTurn: IcebreakerTurn
  fadedMarkers: SpectrumMarker[]
}

const IcebreakerSpectrumAnswer = (props: Props) => {
  const {meetingId, roundId, picture, ends, viewerTurn, fadedMarkers} = props
  const {userId, preferredName, picture: avatar, responseText} = viewerTurn
  const [position, pickPosition] = useIcebreakerSpectrumPosition(
    meetingId,
    roundId,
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
