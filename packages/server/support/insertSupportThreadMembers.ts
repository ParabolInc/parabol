import {GraphQLError} from 'graphql'
import type {Transaction} from 'kysely'
import type {NonEmptyArray} from 'parabol-client/types/generics'
import type {DB} from '../postgres/types/pg'

export interface NewSupportThreadMember {
  userId: string
  isStaff: boolean
}

export default async function insertSupportThreadMembers(
  trx: Transaction<DB>,
  threadId: number,
  members: NonEmptyArray<NewSupportThreadMember>
): Promise<string[]> {
  const lockedThread = await trx
    .selectFrom('SupportThread')
    .select('id')
    .where('id', '=', threadId)
    .forKeyShare()
    .executeTakeFirst()
  if (!lockedThread) {
    throw new GraphQLError('Support thread not found', {extensions: {code: 'NOT_FOUND'}})
  }
  const membersInUserIdOrder = members
    .filter(({userId}, index) => members.findIndex((member) => member.userId === userId) === index)
    .sort((a, b) => (a.userId > b.userId ? 1 : -1))
  const insertedMembers = await trx
    .insertInto('SupportThreadMember')
    .values(membersInUserIdOrder.map(({userId, isStaff}) => ({threadId, userId, isStaff})))
    .onConflict((oc) => oc.columns(['threadId', 'userId']).doNothing())
    .returning('userId')
    .execute()
  return insertedMembers.map(({userId}) => userId)
}
