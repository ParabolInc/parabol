import type {CheckInTurn} from './CheckInTurn'
import IcebreakerLineInput from './IcebreakerLineInput'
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

const IcebreakerSpectrumAnswer = ({meetingId, picture, ends, viewerTurn, fadedMarkers}: Props) => {
  const {userId, preferredName, picture: avatar} = viewerTurn
  const [position, pickPosition] = useCheckInSpectrumPosition(
    meetingId,
    viewerTurn.spectrumPosition
  )
  const viewerMarker = {
    userId,
    preferredName,
    picture: avatar,
    position: position ?? 0.5,
    isFaint: position === null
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

export default IcebreakerSpectrumAnswer
