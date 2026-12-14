import type {CheckInCardKind} from '../../../utils/checkInDeck'
import {dealCheckInCard, getCheckInHistory} from '../../../utils/dealCheckInCard'
import type {DataLoaderWorker} from '../../graphql'

// picture and spectrum cards are dealt once the Icebreaker can show them
const DEALT_KINDS: CheckInCardKind[] = ['question']

export const dealCheckInCardForTeam = async (
  teamId: string,
  dataLoader: DataLoaderWorker,
  skippedCardIds: string[] = []
) => {
  const [completedMeetings, activeMeetings] = await Promise.all([
    dataLoader.get('completedMeetingsByTeamId').load(teamId),
    dataLoader.get('activeMeetingsByTeamId').load(teamId)
  ])
  const {lastPlayedAt, previousKind} = getCheckInHistory([...completedMeetings, ...activeMeetings])
  return dealCheckInCard({kinds: DEALT_KINDS, lastPlayedAt, skippedCardIds, previousKind})
}
