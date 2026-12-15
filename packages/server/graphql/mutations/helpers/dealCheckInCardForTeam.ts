import type {CheckInCardKind} from '../../../utils/checkInDeck'
import {dealCheckInCard, getCheckInHistory} from '../../../utils/dealCheckInCard'
import type {DataLoaderWorker} from '../../graphql'

// picture cards are answered by searching Klipy, so a server without it deals none
export const isGifSearchAvailable = () =>
  (process.env.GIF_PROVIDER || 'klipy') === 'klipy' && !!process.env.GIF_SECRET

// a meeting opens with any kind of card the Icebreaker can show
export const getOpeningCheckInCardKinds = (): CheckInCardKind[] =>
  isGifSearchAvailable() ? ['question', 'spectrum', 'picture'] : ['question', 'spectrum']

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
  // a meeting starts right after its card is dealt, so the team's active meetings must be read again after it's saved
  dataLoader.get('activeMeetingsByTeamId').clear(teamId)
  const {lastPlayedAt, previousKind} = getCheckInHistory([...completedMeetings, ...activeMeetings])
  return dealCheckInCard({kinds, lastPlayedAt, skippedCardIds, previousKind})
}
