import type {ReactNode} from 'react'
import type {CheckInTurn} from './CheckInTurn'
import IcebreakerSpectrumAnswer from './IcebreakerSpectrumAnswer'
import type {SpectrumMarker} from './SpectrumMarker'
import SpectrumPicture from './SpectrumPicture'
import type {SpectrumPicture as SpectrumPictureName} from './spectrumScenes'

interface Props {
  meetingId: string
  picture: SpectrumPictureName
  cardEnds: readonly string[] | null
  speakerTurn: CheckInTurn
  turns: CheckInTurn[]
  viewerId: string
  header: ReactNode
}

const toMarker = (turn: CheckInTurn, isFaint: boolean): SpectrumMarker[] =>
  turn.spectrumPosition === null
    ? []
    : [
        {
          userId: turn.userId,
          preferredName: turn.preferredName,
          picture: turn.picture,
          position: turn.spectrumPosition,
          isFaint
        }
      ]

const IcebreakerSpectrumStage = (props: Props) => {
  const {meetingId, picture, cardEnds, speakerTurn, turns, viewerId, header} = props
  const isViewerSpeaking = speakerTurn.userId === viewerId
  // on a trail everyone names their own ends, so only the person speaking stands on it
  const fadedMarkers = cardEnds
    ? turns
        .filter(({stageId, isComplete}) => isComplete && stageId !== speakerTurn.stageId)
        .flatMap((turn) => toMarker(turn, true))
    : []
  const firstName = speakerTurn.preferredName.split(' ')[0]
  const floorText = isViewerSpeaking
    ? 'Click the picture where you are, or use the arrow keys'
    : speakerTurn.spectrumPosition === null
      ? `${firstName} is finding a spot`
      : `Here’s where ${firstName} is`
  const ends: [string, string] = cardEnds
    ? [cardEnds[0] ?? '', cardEnds[1] ?? '']
    : [speakerTurn.spectrumStartLabel ?? '', speakerTurn.spectrumEndLabel ?? '']
  return (
    <div className='flex w-full flex-col items-center gap-3'>
      {header}
      <p className='m-0 text-fg-secondary text-sm'>{floorText}</p>
      {isViewerSpeaking ? (
        <IcebreakerSpectrumAnswer
          meetingId={meetingId}
          picture={picture}
          cardEnds={cardEnds}
          viewerTurn={speakerTurn}
          fadedMarkers={fadedMarkers}
        />
      ) : (
        <>
          <SpectrumPicture
            picture={picture}
            ends={ends}
            markers={[...fadedMarkers, ...toMarker(speakerTurn, false)]}
            viewerId={viewerId}
          />
          {speakerTurn.responseText && (
            <p className='m-0 max-w-[30rem] text-center text-base text-fg-primary italic'>
              {`“${speakerTurn.responseText}”`}
            </p>
          )}
        </>
      )}
    </div>
  )
}

export default IcebreakerSpectrumStage
