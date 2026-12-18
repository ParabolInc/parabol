import {GraphQLError} from 'graphql'
import {sql} from 'kysely'
import getKysely from '../getKysely'
import type {IcebreakerCard, IcebreakerCardKind} from '../types'
import selectPlayedIcebreakers from './selectPlayedIcebreakers'

// Deals a card the team never played while one is left, else the one it played longest ago. Either way it prefers
// a kind other than the picture or spectrum card the team played last, and a card swapped away in this meeting
// comes back only once every other card was
const dealIcebreakerCard = async (
  teamId: string,
  kinds: readonly IcebreakerCardKind[],
  skippedCardIds: readonly string[] = []
) => {
  const card = await getKysely()
    .with('PlayedCard', (qc) =>
      qc
        .selectFrom(selectPlayedIcebreakers(teamId).as('PlayedIcebreaker'))
        .select(({fn}) => ['cardId', fn.max('playedAt').as('lastPlayedAt')])
        .where('cardId', 'is not', null)
        .groupBy('cardId')
    )
    .with('PreviousCard', (qc) =>
      qc
        .selectFrom('PlayedCard')
        .innerJoin('IcebreakerCard', 'IcebreakerCard.id', 'PlayedCard.cardId')
        .select('IcebreakerCard.kind')
        .orderBy('PlayedCard.lastPlayedAt', 'desc')
        .limit(1)
    )
    .selectFrom('IcebreakerCard')
    .leftJoin('PlayedCard', 'PlayedCard.cardId', 'IcebreakerCard.id')
    .selectAll('IcebreakerCard')
    .where('IcebreakerCard.kind', 'in', kinds)
    .orderBy((eb) => eb('IcebreakerCard.id', '=', eb.fn.any(eb.val(skippedCardIds))))
    .orderBy((eb) => eb('PlayedCard.lastPlayedAt', 'is not', null))
    .orderBy((eb) =>
      eb(
        'IcebreakerCard.kind',
        '=',
        eb.selectFrom('PreviousCard').select('kind').where('kind', '!=', 'question')
      )
    )
    .orderBy('PlayedCard.lastPlayedAt')
    .orderBy(sql`random()`)
    .limit(1)
    .$narrowType<Pick<IcebreakerCard, 'spectrum'>>()
    .executeTakeFirst()
  if (!card) {
    throw new GraphQLError(`The Icebreaker deck has no ${kinds.join(' or ')} cards`, {
      extensions: {code: 'INTERNAL_SERVER_ERROR'}
    })
  }
  return card
}

export default dealIcebreakerCard
