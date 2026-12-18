import IcebreakerAnswerCard from './IcebreakerAnswerCard'
import IcebreakerSpectrumAnswer from './IcebreakerSpectrumAnswer'
import type {IcebreakerTurn} from './IcebreakerTurn'
import type {SpectrumEnds} from './SpectrumEndWords'
import type {SpectrumMarker} from './SpectrumMarker'
import SpectrumPicture from './SpectrumPicture'
import type {SpectrumPicture as SpectrumPictureName} from './spectrumScenes'

interface Props {
  meetingId: string
  roundId: string
  picture: SpectrumPictureName
  ends: SpectrumEnds
  speakerTurn: IcebreakerTurn
  turns: IcebreakerTurn[]
  viewerId: string
}

const toMarker = (turn: IcebreakerTurn, isFaint: boolean): SpectrumMarker[] =>
  turn.spectrumPosition === null
    ? []
    : [
        {
          userId: turn.userId,
          preferredName: turn.preferredName,
          picture: turn.picture,
          position: turn.spectrumPosition,
          isFaint,
          words: isFaint ? null : turn.responseText
        }
      ]

const IcebreakerSpectrumStage = (props: Props) => {
  const {meetingId, roundId, picture, ends, speakerTurn, turns, viewerId} = props
  const isViewerSpeaking = speakerTurn.userId === viewerId
  const fadedMarkers = turns
    .filter(({stageId, isComplete}) => isComplete && stageId !== speakerTurn.stageId)
    .flatMap((turn) => toMarker(turn, true))
  const firstName = speakerTurn.preferredName.split(' ')[0]
  const floorText = isViewerSpeaking
    ? 'Drag your pin to where you are, or click the line'
    : speakerTurn.spectrumPosition === null
      ? `${firstName} is finding a spot`
      : `Here’s where ${firstName} is`
  return (
    <div className='flex w-full flex-col items-center gap-3'>
      <p className='m-0 text-fg-secondary text-sm'>{floorText}</p>
      <IcebreakerAnswerCard>
        {isViewerSpeaking ? (
          <IcebreakerSpectrumAnswer
            meetingId={meetingId}
            roundId={roundId}
            picture={picture}
            ends={ends}
            viewerTurn={speakerTurn}
            fadedMarkers={fadedMarkers}
          />
        ) : (
          <SpectrumPicture
            picture={picture}
            ends={ends}
            markers={[...fadedMarkers, ...toMarker(speakerTurn, false)]}
            viewerId={viewerId}
          />
        )}
      </IcebreakerAnswerCard>
    </div>
  )
}

export default IcebreakerSpectrumStage
