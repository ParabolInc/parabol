import generateUID from '../../generateUID'
import getKysely from '../../postgres/getKysely'
import getSupportThreadSubject from '../getSupportThreadSubject'
import insertSupportMessage from '../insertSupportMessage'
import parseSupportMessageContent from '../parseSupportMessageContent'
import doc from './doc'

export const CUSTOMER_TEXT = "We're still evaluating. Could we get 2 more weeks?"
export const STAFF_REPLY_TEXT = 'Done. Your trial is extended to Dec 14.'
export const INTERNAL_NOTE_TEXT = 'Trial extension approved by Sales for Acme, 14 days.'

export type SeededSupportThread = {
  threadId: number
  customerMessageId: number
  staffReplyId: number
  internalNoteId: number
}

export type SupportOrgMember = {
  userId: string
  role?: 'BILLING_LEADER' | 'ORG_ADMIN' | null
  removedAt?: Date | null
}

const pg = getKysely()
const orgIds: string[] = []
const userIds: string[] = []

export const insertSupportUser = async (label: string) => {
  const id = `support${label}|${generateUID()}`
  await pg
    .insertInto('User')
    .values({
      id,
      email: `${id}@example.com`,
      picture: 'https://example.com/pic.png',
      preferredName: id
    })
    .execute()
  userIds.push(id)
  return id
}

export const insertSupportOrg = async (members: SupportOrgMember[], name = 'Support Org') => {
  const orgId = `supportOrg|${generateUID()}`
  await pg.insertInto('Organization').values({id: orgId, name}).execute()
  orgIds.push(orgId)
  if (members.length) {
    await pg
      .insertInto('OrganizationUser')
      .values(
        members.map(({userId, role = null, removedAt = null}) => ({
          id: `${orgId}:${userId}`,
          orgId,
          userId,
          role,
          removedAt
        }))
      )
      .execute()
  }
  return orgId
}

export const seedSupportThread = async ({
  orgId,
  customerId,
  staffId
}: {
  orgId: string
  customerId: string
  staffId: string
}): Promise<SeededSupportThread> => {
  const {id: threadId} = await pg
    .insertInto('SupportThread')
    .values({
      orgId,
      subject: getSupportThreadSubject(CUSTOMER_TEXT),
      startedBy: customerId,
      lastMessageAt: new Date()
    })
    .returning('id')
    .executeTakeFirstOrThrow()
  await pg
    .insertInto('SupportThreadMember')
    .values({threadId, userId: customerId, isStaff: false})
    .execute()
  await pg
    .insertInto('SupportThreadMember')
    .values({threadId, userId: staffId, isStaff: true})
    .execute()
  const send = (authorId: string, text: string, isStaffAuthor: boolean, isInternal = false) =>
    pg.transaction().execute(async (trx) => {
      const {messageId} = await insertSupportMessage(trx, {
        threadId,
        authorId,
        isStaffAuthor,
        isInternal,
        ...parseSupportMessageContent(doc(text), [])
      })
      return messageId
    })
  const customerMessageId = await send(customerId, CUSTOMER_TEXT, false)
  const staffReplyId = await send(staffId, STAFF_REPLY_TEXT, true)
  const internalNoteId = await send(staffId, INTERNAL_NOTE_TEXT, true, true)
  return {threadId, customerMessageId, staffReplyId, internalNoteId}
}

export const cleanUpSupportSeeds = async () => {
  const orgIdsToDelete = orgIds.splice(0)
  const userIdsToDelete = userIds.splice(0)
  if (orgIdsToDelete.length) {
    await pg.deleteFrom('Organization').where('id', 'in', orgIdsToDelete).execute()
  }
  if (userIdsToDelete.length) {
    await pg.deleteFrom('User').where('id', 'in', userIdsToDelete).execute()
  }
}
