import type {CheckInCardKind} from '../../../utils/checkInDeck'
import {dealCheckInCard, getCheckInHistory} from '../../../utils/dealCheckInCard'
import type {DataLoaderWorker} from '../../graphql'

// a meeting opens with any kind of card the Icebreaker can show
export const OPENING_CHECK_IN_CARD_KINDS: CheckInCardKind[] = ['question', 'spectrum']

export const dealCheckInCardForTeam = async (
  teamId: string,
  dataLoader: DataLoaderWorker,
  kinds: readonly CheckInCardKind[],
  skippedCardIds: string[] = []
) => {
  const [completedMeetings, activeMeetings] = await Promise.all([
    dataLoader.get('completedMeetingsByTeamId').load(teamId),
    dataLoader.get('activeMeetingsByTeamId').load(teamId)
  ])
  const {lastPlayedAt, previousKind} = getCheckInHistory([...completedMeetings, ...activeMeetings])
  return dealCheckInCard({kinds, lastPlayedAt, skippedCardIds, previousKind})
}
