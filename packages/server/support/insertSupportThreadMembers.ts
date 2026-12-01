import {GraphQLError} from 'graphql'
import type {Transaction} from 'kysely'
import type {DB} from '../postgres/types/pg'

export interface NewSupportThreadMember {
  userId: string
  isStaff: boolean
}

export default async function insertSupportThreadMembers(
  trx: Transaction<DB>,
  threadId: number,
  members: NewSupportThreadMember[]
): Promise<void> {
  const lockedThread = await trx
    .selectFrom('SupportThread')
    .select('id')
    .where('id', '=', threadId)
    .forKeyShare()
    .executeTakeFirst()
  if (!lockedThread) {
    throw new GraphQLError('Support thread not found', {extensions: {code: 'NOT_FOUND'}})
  }
  const membersOncePerUser = members.filter(
    ({userId}, index) => members.findIndex((member) => member.userId === userId) === index
  )
  await trx
    .insertInto('SupportThreadMember')
    .values(membersOncePerUser.map(({userId, isStaff}) => ({threadId, userId, isStaff})))
    .onConflict((oc) => oc.columns(['threadId', 'userId']).doNothing())
    .execute()
}
