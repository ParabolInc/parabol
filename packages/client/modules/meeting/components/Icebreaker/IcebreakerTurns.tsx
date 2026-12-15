import type {CheckInTurn} from './CheckInTurn'
import IcebreakerTurnTile from './IcebreakerTurnTile'

interface Props {
  turns: CheckInTurn[]
  speakerStageId: string
  viewerId: string
  isRoundRestarted: boolean
}

const IcebreakerTurns = ({turns, speakerStageId, viewerId, isRoundRestarted}: Props) => {
  const speakerIdx = turns.findIndex(({stageId}) => stageId === speakerStageId)
  return (
    <div className='hidden w-full flex-col items-center gap-2 sm:flex'>
      <span className='text-fg-muted text-xs'>
        {isRoundRestarted ? 'Turns · the round started over' : 'Turns'}
      </span>
      <ol aria-label='Turns' className='m-0 flex list-none flex-wrap justify-center gap-2 p-0'>
        {turns.map((turn, idx) => (
          <IcebreakerTurnTile
            key={turn.stageId}
            turn={turn}
            isSpeaking={idx === speakerIdx}
            isNext={idx === speakerIdx + 1}
            isViewer={turn.userId === viewerId}
          />
        ))}
      </ol>
    </div>
  )
}

export default IcebreakerTurns
