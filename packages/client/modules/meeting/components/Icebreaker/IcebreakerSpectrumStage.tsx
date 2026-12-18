import IcebreakerAnswerCard from './IcebreakerAnswerCard'
import IcebreakerSpectrumAnswer from './IcebreakerSpectrumAnswer'
import type {IcebreakerTurn} from './IcebreakerTurn'
import type {IcebreakerSpectrum} from './icebreakerCardKinds'
import type {SpectrumMarker} from './SpectrumMarker'
import SpectrumPicture from './SpectrumPicture'

interface Props {
  meetingId: string
  roundId: string
  spectrum: IcebreakerSpectrum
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
  const {meetingId, roundId, spectrum, speakerTurn, turns, viewerId} = props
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
            spectrum={spectrum}
            viewerTurn={speakerTurn}
            fadedMarkers={fadedMarkers}
          />
        ) : (
          <SpectrumPicture
            spectrum={spectrum}
            markers={[...fadedMarkers, ...toMarker(speakerTurn, false)]}
            viewerId={viewerId}
          />
        )}
      </IcebreakerAnswerCard>
    </div>
  )
}

export default IcebreakerSpectrumStage
