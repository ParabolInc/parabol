import {GraphQLError} from 'graphql'
import {sql} from 'kysely'
import TeamPromptResponseId from 'parabol-client/shared/gqlIds/TeamPromptResponseId'
import {SubscriptionChannel, Threshold} from 'parabol-client/types/constEnums'
import type {ValueOf} from '../../../../client/types/generics'
import type {DataLoaderInstance} from '../../../dataloader/RootDataLoader'
import getKysely from '../../../postgres/getKysely'
import {getUserId} from '../../../utils/authorization'
import getGroupedReactjis from '../../../utils/getGroupedReactjis'
import publish from '../../../utils/publish'
import type {GQLContext} from '../../graphql'
import {loadCheckInTurn} from '../../mutations/helpers/loadCheckInTurn'
import type {MutationResolvers, ReactableEnum} from '../resolverTypes'
import {getReactableType} from '../types/Reactable'

export const getReactable = async (
  reactableDBId: string | number,
  reactableType: ReactableEnum,
  dataLoader: DataLoaderInstance,
  meetingId: string
) => {
  if (reactableType === 'CHECK_IN_STAGE') {
    const turn = await loadCheckInTurn(meetingId, String(reactableDBId), dataLoader)
    return turn?.isStarted ? {...turn.stage, reactjis: turn.reactjis} : undefined
  }
  if (reactableType === 'RESPONSE') {
    const response = await dataLoader.get('teamPromptResponses').load(reactableDBId as number)
    return response?.sharedAt ? response : undefined
  }
  if (reactableType === 'COMMENT') {
    return dataLoader.get('comments').load(reactableDBId as string)
  }
  return dataLoader.get('retroReflections').load(reactableDBId as string)
}

const tableLookup = {
  RESPONSE: 'TeamPromptResponse',
  COMMENT: 'Comment',
  REFLECTION: 'RetroReflection'
} as const

const addReactjiToReactable: MutationResolvers['addReactjiToReactable'] = async (
  _source: unknown,
  {reactableId, reactableType, reactji, isRemove, meetingId},
  {authToken, dataLoader, socketId: mutatorId}: GQLContext
) => {
  const pg = getKysely()
  const viewerId = getUserId(authToken)
  const operationId = dataLoader.share()
  const subOptions = {mutatorId, operationId}

  const reactableDBId =
    reactableType === 'RESPONSE' ? TeamPromptResponseId.split(reactableId) : reactableId

  const reactable = await getReactable(reactableDBId, reactableType, dataLoader, meetingId)

  if (!reactable) {
    throw new GraphQLError('Item does not exist', {extensions: {code: 'NOT_FOUND'}})
  }
  const {reactjis} = reactable
  const verifiedType = getReactableType(reactable)
  if (verifiedType !== reactableType) {
    throw new GraphQLError('Unknown item', {extensions: {code: 'BAD_USER_INPUT'}})
  }

  // VALIDATION
  // the emoji data is megabytes of heap once parsed, so the first reactji evaluates it instead of every server's startup
  const {default: emojiIds} = await import(/* webpackMode: "eager" */ '../../../utils/emojiIds')
  if (!emojiIds.includes(reactji)) {
    throw new GraphQLError('invalid emoji', {extensions: {code: 'BAD_USER_INPUT'}})
  }

  // a turn takes reactions once it has an answer to react to, and never from its author
  if (reactableType === 'CHECK_IN_STAGE' && !isRemove) {
    const turn = await loadCheckInTurn(meetingId, reactableId, dataLoader)
    if (turn?.authorId === viewerId) {
      throw new GraphQLError('You can’t react to your own answer', {
        extensions: {code: 'FORBIDDEN'}
      })
    }
    if (!turn?.isAnswered) {
      throw new GraphQLError('There’s no answer to react to yet', {
        extensions: {code: 'CONFLICT'}
      })
    }
  }

  if (!isRemove) {
    const groupedReactjis = getGroupedReactjis(reactjis, viewerId, reactableId)
    const nextReactjiId = `${reactableId}:${reactji}`
    const isReactjiPresent = !!groupedReactjis.find((agg) => agg.id === nextReactjiId)
    if (!isReactjiPresent && groupedReactjis.length >= Threshold.MAX_REACTJIS) {
      throw new GraphQLError('Reactji limit reached', {extensions: {code: 'CONFLICT'}})
    }
  }

  // RESOLUTION
  const reactjiValue = sql`(${reactji},${viewerId})::"Reactji"`
  const updateCheckInTurn = async () => {
    const turn = await loadCheckInTurn(meetingId, reactableId, dataLoader)
    if (!turn) return
    await pg
      .updateTable('CheckInResponse')
      .set({
        reactjis: isRemove
          ? sql`array_remove("reactjis", ${reactjiValue})`
          : sql`arr_append_uniq("reactjis", ${reactjiValue})`
      })
      .where('meetingId', '=', meetingId)
      .where('roundId', '=', turn.roundId)
      .where('userId', '=', turn.authorId)
      .execute()
  }

  const updatePG = async (pgTable: ValueOf<typeof tableLookup>) => {
    if (isRemove) {
      await pg
        .updateTable(pg.dynamic.table(pgTable).as('t'))
        .set({
          reactjis: sql`array_remove("reactjis", ${reactjiValue})`
        })
        .where('id', '=', reactableDBId)
        .execute()
    } else {
      await pg
        .updateTable(pg.dynamic.table(pgTable).as('t'))
        .set({
          reactjis: sql`arr_append_uniq("reactjis", ${reactjiValue})`
        })
        .where('id', '=', reactableDBId)
        .execute()
    }
  }

  if (reactableType === 'CHECK_IN_STAGE') {
    await updateCheckInTurn()
  } else {
    await updatePG(tableLookup[reactableType])
  }
  dataLoader.clearAll(['comments', 'teamPromptResponses', 'retroReflections', 'checkInResponses'])

  const data = {reactableId: reactableDBId, reactableType, meetingId}

  if (meetingId) {
    publish(
      SubscriptionChannel.MEETING,
      meetingId,
      'AddReactjiToReactablePayload',
      data,
      subOptions
    )
  }
  return data
}

export default addReactjiToReactable
