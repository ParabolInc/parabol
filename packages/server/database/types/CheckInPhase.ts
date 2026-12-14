import {makeCheckinGreeting, makeCheckinQuestion} from 'parabol-client/utils/makeCheckinGreeting'
import type {CheckInCard} from '../../utils/checkInDeck'
import {toStoredCheckInQuestion} from '../../utils/dealCheckInCard'
import type CheckInStage from './CheckInStage'
import GenericMeetingPhase from './GenericMeetingPhase'

interface Input {
  teamId: string
  meetingCount: number
  stages: [CheckInStage, ...CheckInStage[]]
  card?: CheckInCard | null
}
export default class CheckInPhase extends GenericMeetingPhase {
  checkInGreeting: {content: string; language: string}
  checkInQuestion: string
  checkInCardId?: string
  stages: [CheckInStage, ...CheckInStage[]]
  phaseType = 'checkin' as const

  constructor(input: Input) {
    super('checkin')
    const {teamId, meetingCount, stages, card} = input
    this.checkInGreeting = makeCheckinGreeting(meetingCount, teamId)
    this.checkInQuestion = toStoredCheckInQuestion(
      card?.text ?? makeCheckinQuestion(meetingCount, teamId)
    )
    if (card) this.checkInCardId = card.id
    this.stages = stages
  }
}
