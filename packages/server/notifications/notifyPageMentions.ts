import type {Selectable} from 'kysely'
import {getNewDataLoader} from '../dataloader/getNewDataLoader'
import generateUID from '../generateUID'
import getKysely from '../postgres/getKysely'
import type {Notification} from '../postgres/types/pg'
import {Logger} from '../utils/Logger'
import isFeatureOnForUser from '../whatsNew/isFeatureOnForUser'
import insertAndPublishNotifications from './insertAndPublishNotifications'

export type PageMention = {mentionedUserId: string; authorId: string}

const MAX_NOTIFIED_PER_SAVE = 50

const findEligibleMentionedUserIds = async (
  pageId: number,
  authorId: string,
  mentionedUserIds: string[]
) => {
  const eligibleUsers = await getKysely()
    .selectFrom('User')
    .select('User.id')
    .where('User.id', 'in', mentionedUserIds)
    .where('User.id', '!=', authorId)
    .where('User.isRemoved', '=', false)
    .where((eb) =>
      eb.exists(
        eb
          .selectFrom('OrganizationUser as mentionedMembership')
          .innerJoin(
            'OrganizationUser as authorMembership',
            'authorMembership.orgId',
            'mentionedMembership.orgId'
          )
          .select(eb.lit(1).as('sharesOrganization'))
          .whereRef('mentionedMembership.userId', '=', 'User.id')
          .where('mentionedMembership.removedAt', 'is', null)
          .where('authorMembership.userId', '=', authorId)
          .where('authorMembership.removedAt', 'is', null)
      )
    )
    .where((eb) =>
      eb.not(
        eb.exists(
          eb
            .selectFrom('Notification')
            .select(eb.lit(1).as('hasUnreadMention'))
            .whereRef('Notification.userId', '=', 'User.id')
            .where('Notification.type', '=', 'PAGE_MENTIONED')
            .where('Notification.status', '=', 'UNREAD')
            .where('Notification.pageId', '=', pageId)
            .where('Notification.authorId', '=', authorId)
        )
      )
    )
    .execute()
  return new Set(eligibleUsers.map(({id}) => id))
}

export default async function notifyPageMentions(
  pageId: number,
  mentions: PageMention[]
): Promise<Selectable<Notification>[]> {
  if (mentions.length === 0) return []
  const page = await getKysely()
    .selectFrom('Page')
    .select('id')
    .where('id', '=', pageId)
    .where('deletedAt', 'is', null)
    .executeTakeFirst()
  if (!page) return []

  const mentionedUserIdsByAuthorId = new Map<string, Set<string>>()
  const distinctMentions: PageMention[] = []
  for (const mention of mentions) {
    const mentionedUserIds = mentionedUserIdsByAuthorId.get(mention.authorId) ?? new Set<string>()
    if (mentionedUserIds.has(mention.mentionedUserId)) continue
    mentionedUserIds.add(mention.mentionedUserId)
    mentionedUserIdsByAuthorId.set(mention.authorId, mentionedUserIds)
    distinctMentions.push(mention)
  }

  const eligibleUserIdsByAuthorId = new Map(
    await Promise.all(
      [...mentionedUserIdsByAuthorId].map(
        async ([authorId, mentionedUserIds]) =>
          [
            authorId,
            await findEligibleMentionedUserIds(pageId, authorId, [...mentionedUserIds])
          ] as const
      )
    )
  )
  const eligibleMentions = distinctMentions.filter(({authorId, mentionedUserId}) =>
    eligibleUserIdsByAuthorId.get(authorId)?.has(mentionedUserId)
  )

  const dataLoader = getNewDataLoader('notifyPageMentions')
  let flaggedMentions: PageMention[]
  try {
    const flagStates = await Promise.all(
      eligibleMentions.map(({mentionedUserId}) =>
        isFeatureOnForUser(mentionedUserId, 'Notifications', dataLoader)
      )
    )
    flaggedMentions = eligibleMentions.filter((_, index) => flagStates[index])
  } finally {
    dataLoader.dispose()
  }

  const mentionsToNotify = flaggedMentions.slice(0, MAX_NOTIFIED_PER_SAVE)
  const droppedCount = flaggedMentions.length - mentionsToNotify.length
  if (droppedCount > 0) {
    Logger.warn(
      `notifyPageMentions: ${droppedCount} mentions on page ${pageId} were not notified, over the limit of ${MAX_NOTIFIED_PER_SAVE} per save`
    )
  }

  return insertAndPublishNotifications(
    mentionsToNotify.map(({mentionedUserId, authorId}) => ({
      id: generateUID(),
      type: 'PAGE_MENTIONED' as const,
      userId: mentionedUserId,
      pageId,
      authorId
    }))
  )
}
