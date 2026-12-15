import type {CheckInTurn} from './CheckInTurn'

const getCheckInAnswerStatus = (turns: CheckInTurn[], viewerIdx: number, speakerIdx: number) => {
  if (turns[viewerIdx]?.isComplete) return 'You answered'
  if (viewerIdx === speakerIdx + 1) return 'You’re next'
  const turnBefore = turns[viewerIdx - 1]
  return turnBefore ? `After ${turnBefore.preferredName.split(' ')[0]}` : 'You’re up soon'
}

export default getCheckInAnswerStatus
