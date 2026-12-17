import {makeCheckinGreeting, makeCheckinQuestion} from 'parabol-client/utils/makeCheckinGreeting'
import {toStoredIcebreakerQuestion} from '../../utils/dealIcebreakerCard'
import type {IcebreakerCard} from '../../utils/icebreakerDeck'
import type CheckInStage from './CheckInStage'
import GenericMeetingPhase from './GenericMeetingPhase'

interface Input {
  teamId: string
  meetingCount: number
  stages: [CheckInStage, ...CheckInStage[]]
  card?: IcebreakerCard | null
}
export default class CheckInPhase extends GenericMeetingPhase {
  checkInGreeting: {content: string; language: string}
  checkInQuestion: string
  icebreakerCardId?: string
  stages: [CheckInStage, ...CheckInStage[]]
  phaseType = 'checkin' as const

  constructor(input: Input) {
    super('checkin')
    const {teamId, meetingCount, stages, card} = input
    this.checkInGreeting = makeCheckinGreeting(meetingCount, teamId)
    this.checkInQuestion = toStoredIcebreakerQuestion(
      card?.text ?? makeCheckinQuestion(meetingCount, teamId)
    )
    if (card) this.icebreakerCardId = card.id
    this.stages = stages
  }
}
