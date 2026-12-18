import type {IcebreakerTurn} from './IcebreakerTurn'
import type {IcebreakerSpectrum} from './icebreakerCardKinds'
import type {SpectrumMarker} from './SpectrumMarker'
import SpectrumPicture from './SpectrumPicture'
import useIcebreakerSpectrumPosition from './useIcebreakerSpectrumPosition'

interface Props {
  meetingId: string
  roundId: string
  spectrum: IcebreakerSpectrum
  viewerTurn: IcebreakerTurn
  fadedMarkers: SpectrumMarker[]
}

const IcebreakerSpectrumAnswer = (props: Props) => {
  const {meetingId, roundId, spectrum, viewerTurn, fadedMarkers} = props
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
      spectrum={spectrum}
      markers={[...fadedMarkers, viewerMarker]}
      viewerId={userId}
      onPick={pickPosition}
    />
  )
}

export default IcebreakerSpectrumAnswer
