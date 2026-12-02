import type {GraphQLResolveInfo} from 'graphql'
import ms from 'ms'
import {getNewDataLoader} from '../../../../dataloader/getNewDataLoader'
import generateUID from '../../../../generateUID'
import getKysely from '../../../../postgres/getKysely'
import type {GQLContext} from '../../../graphql'
import verifiedInvitation from '../verifiedInvitation'

const resolve = verifiedInvitation
if (typeof resolve !== 'function') throw new Error('resolver must be a function')

const pg = getKysely()
const orgId = `verifiedInvitationOrg|${generateUID()}`
const inviterId = `verifiedInvitationInviter|${generateUID()}`
const inviteeId = `verifiedInvitationInvitee|${generateUID()}`
const inviterEmail = `${inviterId}@example.com`
const inviteeEmail = `${inviteeId}@example.com`

const addInvitation = async (isMassInvite: boolean) => {
  const teamId = `verifiedInvitationTeam|${generateUID()}`
  const token = generateUID()
  await pg.insertInto('Team').values({id: teamId, name: 'The team', orgId}).execute()
  await pg
    .insertInto('TeamInvitation')
    .values({
      id: generateUID(),
      email: inviteeEmail,
      expiresAt: new Date(Date.now() + ms('1d')),
      invitedBy: inviterId,
      isMassInvite,
      teamId,
      token
    })
    .execute()
  return {teamId, token}
}

const verify = async (token: string) => {
  const dataLoader = getNewDataLoader('verifiedInvitation.test')
  try {
    return await resolve({}, {token}, {dataLoader} as GQLContext, {} as GraphQLResolveInfo)
  } finally {
    dataLoader.dispose()
  }
}

beforeAll(async () => {
  await pg
    .insertInto('User')
    .values([
      {id: inviterId, email: inviterEmail, picture: '', preferredName: 'Inviter'},
      {id: inviteeId, email: inviteeEmail, picture: '', preferredName: 'Invitee'}
    ])
    .execute()
  await pg.insertInto('Organization').values({id: orgId, name: 'The org'}).execute()
})

afterAll(async () => {
  await pg.deleteFrom('Team').where('orgId', '=', orgId).execute()
  await pg.deleteFrom('Organization').where('id', '=', orgId).execute()
  await pg.deleteFrom('User').where('id', 'in', [inviterId, inviteeId]).execute()
  await pg.destroy()
})

test('an email invitation is valid until its team is archived', async () => {
  const {teamId, token} = await addInvitation(false)
  const activeTeamPayload = await verify(token)
  expect(activeTeamPayload).not.toHaveProperty('errorType')
  expect(activeTeamPayload).toMatchObject({
    teamName: 'The team',
    teamInvitation: {token, email: inviteeEmail},
    userId: inviteeId
  })

  await pg.updateTable('Team').set({isArchived: true}).where('id', '=', teamId).execute()
  expect(await verify(token)).toEqual({
    errorType: 'expired',
    teamName: 'The team',
    inviterName: 'Inviter',
    inviterEmail
  })
})

test('an invite link token is not found', async () => {
  const {token} = await addInvitation(true)
  expect(await verify(token)).toEqual({errorType: 'notFound'})
})
