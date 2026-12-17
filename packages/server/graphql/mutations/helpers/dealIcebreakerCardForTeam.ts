import {dealIcebreakerCard, getIcebreakerHistory} from '../../../utils/dealIcebreakerCard'
import type {IcebreakerCardKind} from '../../../utils/icebreakerDeck'
import type {DataLoaderWorker} from '../../graphql'

// picture cards are answered by searching Klipy, so a server without it deals none
export const isGifSearchAvailable = () =>
  (process.env.GIF_PROVIDER || 'klipy') === 'klipy' && !!process.env.GIF_SECRET

// a meeting opens with any kind of card the Icebreaker can show
export const getOpeningIcebreakerCardKinds = (): IcebreakerCardKind[] =>
  isGifSearchAvailable() ? ['question', 'spectrum', 'picture'] : ['question', 'spectrum']

export const dealIcebreakerCardForTeam = async (
  teamId: string,
  dataLoader: DataLoaderWorker,
  kinds: readonly IcebreakerCardKind[],
  skippedCardIds: string[] = []
) => {
  const [completedMeetings, activeMeetings] = await Promise.all([
    dataLoader.get('completedMeetingsByTeamId').load(teamId),
    dataLoader.get('activeMeetingsByTeamId').load(teamId)
  ])
  // a meeting starts right after its card is dealt, so the team's active meetings must be read again after it's saved
  dataLoader.get('activeMeetingsByTeamId').clear(teamId)
  const {lastPlayedAt, previousKind} = getIcebreakerHistory([
    ...completedMeetings,
    ...activeMeetings
  ])
  return dealIcebreakerCard({kinds, lastPlayedAt, skippedCardIds, previousKind})
}
