import getEndingSoonMeetings from './getEndingSoonMeetings'
import getNowCards, {type NowCard, type NowCardsInput, type NowMeeting} from './getNowCards'

export interface ActivitiesNow {
  nowCards: NowCard[]
  endingSoonMeetings: NowMeeting[]
  isNowQuiet: boolean
}

const getActivitiesNow = (input: NowCardsInput): ActivitiesNow => {
  const {teams, teamFilterIds} = input
  const nowCards = getNowCards(input)
  const endingSoonMeetings = getEndingSoonMeetings({teams, teamFilterIds})
  return {
    nowCards,
    endingSoonMeetings,
    isNowQuiet: nowCards.length === 0 && endingSoonMeetings.length > 0
  }
}

export default getActivitiesNow
