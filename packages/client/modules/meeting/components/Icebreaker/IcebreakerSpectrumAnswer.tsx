import {useState} from 'react'
import type {CheckInTurn} from './CheckInTurn'
import IcebreakerLineInput from './IcebreakerLineInput'
import type {SpectrumMarker} from './SpectrumMarker'
import SpectrumPicture from './SpectrumPicture'
import type {SpectrumPicture as SpectrumPictureName} from './spectrumScenes'
import useCheckInSpectrumPosition from './useCheckInSpectrumPosition'

interface Props {
  meetingId: string
  picture: SpectrumPictureName
  cardEnds: readonly string[] | null
  viewerTurn: CheckInTurn
  fadedMarkers: SpectrumMarker[]
}

// a card without ends lets each person name their own, written on the trail's signposts
const IcebreakerSpectrumAnswer = ({
  meetingId,
  picture,
  cardEnds,
  viewerTurn,
  fadedMarkers
}: Props) => {
  const {userId, preferredName, picture: avatar, spectrumStartLabel, spectrumEndLabel} = viewerTurn
  const [position, pickPosition] = useCheckInSpectrumPosition(
    meetingId,
    viewerTurn.spectrumPosition
  )
  const [ownEnds, setOwnEnds] = useState<[string, string]>([
    spectrumStartLabel ?? '',
    spectrumEndLabel ?? ''
  ])
  const ends: [string, string] = cardEnds ? [cardEnds[0] ?? '', cardEnds[1] ?? ''] : ownEnds
  const viewerMarkers =
    position === null ? [] : [{userId, preferredName, picture: avatar, position, isFaint: false}]
  return (
    <div className='flex w-full flex-col gap-3'>
      {!cardEnds && (
        <div className='grid grid-cols-2 gap-2'>
          <IcebreakerLineInput
            meetingId={meetingId}
            field='spectrumStartLabel'
            label='One end'
            savedWords={spectrumStartLabel ?? ''}
            maxLength={40}
            onDraftChange={(start) => setOwnEnds(([, end]) => [start, end])}
          />
          <IcebreakerLineInput
            meetingId={meetingId}
            field='spectrumEndLabel'
            label='The other end'
            savedWords={spectrumEndLabel ?? ''}
            maxLength={40}
            onDraftChange={(end) => setOwnEnds(([start]) => [start, end])}
          />
        </div>
      )}
      <SpectrumPicture
        picture={picture}
        ends={ends}
        markers={[...fadedMarkers, ...viewerMarkers]}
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
