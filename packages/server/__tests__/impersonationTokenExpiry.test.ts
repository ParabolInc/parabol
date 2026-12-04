import ms from 'ms'
import AuthToken from '../database/types/AuthToken'
import generateUID from '../generateUID'
import {getFreshTokenIfNeeded} from '../getFreshTokenIfNeeded'
import getKysely from '../postgres/getKysely'
import {getAuthTokenFromSetCookie, sendPublic, signUp, toAuthCookie} from './common'

const createImposterToken = (sub: string, tms: string[]) =>
  new AuthToken({sub, tms, rol: 'impersonate', lifespan_ms: ms('2h')})

const SESSION_START = new Date('2026-10-31T12:00:00.250Z')

describe('re-issuing a token', () => {
  beforeEach(() => jest.useFakeTimers().setSystemTime(SESSION_START))
  afterEach(() => jest.useRealTimers())

  test('keeps the expiry of an impersonation token', () => {
    const imposterToken = createImposterToken('user:customer', ['team:first'])
    jest.advanceTimersByTime(ms('2m'))
    const {tms, sub, rol, exp} = imposterToken
    const nextAuthToken = new AuthToken({tms: [...tms, 'team:second'], sub, rol, exp})
    expect(nextAuthToken.exp).toBe(imposterToken.exp)
  })

  test('does not let a longer lifespan extend an impersonation', () => {
    const imposterToken = createImposterToken('user:customer', ['team:first'])
    const nextAuthToken = new AuthToken({...imposterToken, lifespan_ms: ms('30d')})
    expect(nextAuthToken.exp).toBe(imposterToken.exp)
  })

  test('in getFreshTokenIfNeeded keeps the expiry of an impersonation token', () => {
    const imposterToken = createImposterToken('user:customer', ['team:first'])
    jest.advanceTimersByTime(ms('2m'))
    const freshToken = getFreshTokenIfNeeded(imposterToken, imposterToken.tms)
    expect(freshToken?.exp).toBe(imposterToken.exp)
  })

  test('in getFreshTokenIfNeeded still extends a regular session', () => {
    const authToken = new AuthToken({sub: 'user:customer', tms: ['team:first']})
    jest.advanceTimersByTime(ms('16d'))
    const freshToken = getFreshTokenIfNeeded(authToken, authToken.tms)
    expect(freshToken?.exp).toBe(authToken.exp + ms('16d') / 1000)
  })

  test('in getFreshTokenIfNeeded keeps when the session started, to the millisecond', () => {
    const authToken = new AuthToken({sub: 'user:customer', tms: ['team:first']})
    jest.advanceTimersByTime(ms('16d'))
    const freshToken = getFreshTokenIfNeeded(authToken, authToken.tms)
    expect(freshToken?.iat).toBeGreaterThan(authToken.iat)
    expect(freshToken?.auth_time).toBe(SESSION_START.getTime() / 1000)
  })

  test('in getFreshTokenIfNeeded dates a session from when its token was issued if the token has no session start', () => {
    const authToken = new AuthToken({sub: 'user:customer', tms: ['team:first']})
    const tokenWithoutStart = {...authToken, auth_time: undefined}
    jest.advanceTimersByTime(ms('1h'))
    const freshToken = getFreshTokenIfNeeded(tokenWithoutStart, ['team:first', 'team:second'])
    expect(freshToken?.auth_time).toBe(Math.floor(SESSION_START.getTime() / 1000))
  })
})

test('addTeam keeps the expiry and the session start of an impersonation cookie', async () => {
  const {userId, teamId, orgId} = await signUp()
  const imposterToken = createImposterToken(userId, [teamId])
  const addTeamResult = await sendPublic({
    query: `
      mutation AddTeam($newTeam: NewTeamInput!) {
        addTeam(newTeam: $newTeam) {
          team {
            id
          }
        }
      }
    `,
    variables: {newTeam: {name: `Team ${generateUID()}`, orgId, isPublic: false}},
    cookie: toAuthCookie(imposterToken)
  })
  expect(addTeamResult.data.addTeam.team.id).toEqual(expect.any(String))
  const renewedToken = getAuthTokenFromSetCookie(addTeamResult.cookie)
  expect(renewedToken?.exp).toBe(imposterToken.exp)
  expect(renewedToken?.auth_time).toBe(imposterToken.auth_time)
})

test('addOrg keeps the expiry and the session start of an impersonation cookie', async () => {
  const {userId, teamId} = await signUp()
  const imposterToken = createImposterToken(userId, [teamId])
  const addOrgResult = await sendPublic({
    query: `
      mutation AddOrg($newTeam: NewTeamInput!, $orgName: String!) {
        addOrg(newTeam: $newTeam, orgName: $orgName) {
          team {
            id
          }
        }
      }
    `,
    variables: {newTeam: {name: 'Second team', orgId: '', isPublic: false}, orgName: 'Second org'},
    cookie: toAuthCookie(imposterToken)
  })
  expect(addOrgResult.errors).toBeUndefined()
  const renewedToken = getAuthTokenFromSetCookie(addOrgResult.cookie)
  expect(renewedToken?.exp).toBe(imposterToken.exp)
  expect(renewedToken?.auth_time).toBe(imposterToken.auth_time)
})

test('joinTeam keeps the expiry and the session start of an impersonation cookie', async () => {
  const {userId, teamId, orgId} = await signUp()
  const publicTeamId = generateUID()
  await getKysely()
    .insertInto('Team')
    .values({id: publicTeamId, name: 'Public team', orgId, isPublic: true})
    .execute()
  const imposterToken = createImposterToken(userId, [teamId])
  const joinTeamResult = await sendPublic({
    query: `
      mutation JoinTeam($teamId: ID!) {
        joinTeam(teamId: $teamId) {
          team {
            id
          }
        }
      }
    `,
    variables: {teamId: publicTeamId},
    cookie: toAuthCookie(imposterToken)
  })
  expect(joinTeamResult.errors).toBeUndefined()
  const renewedToken = getAuthTokenFromSetCookie(joinTeamResult.cookie)
  expect(renewedToken?.exp).toBe(imposterToken.exp)
  expect(renewedToken?.auth_time).toBe(imposterToken.auth_time)
})

test('acceptTeamInvitation keeps the expiry and the session start of an impersonation cookie', async () => {
  const [inviter, invitee] = await Promise.all([signUp(), signUp()])
  await sendPublic({
    query: `
      mutation InviteToTeam($teamId: ID!, $invitees: [Email!]!) {
        inviteToTeam(teamId: $teamId, invitees: $invitees) {
          team {
            id
          }
        }
      }
    `,
    variables: {teamId: inviter.teamId, invitees: [invitee.email]},
    cookie: inviter.cookie
  })
  const {token: invitationToken} = await getKysely()
    .selectFrom('TeamInvitation')
    .select('token')
    .where('email', '=', invitee.email)
    .where('teamId', '=', inviter.teamId)
    .executeTakeFirstOrThrow()
  const imposterToken = createImposterToken(invitee.userId, [invitee.teamId])
  const acceptTeamInvitationResult = await sendPublic({
    query: `
      mutation AcceptTeamInvitation($invitationToken: ID!) {
        acceptTeamInvitation(invitationToken: $invitationToken) {
          team {
            id
          }
        }
      }
    `,
    variables: {invitationToken},
    cookie: toAuthCookie(imposterToken)
  })
  expect(acceptTeamInvitationResult.errors).toBeUndefined()
  const renewedToken = getAuthTokenFromSetCookie(acceptTeamInvitationResult.cookie)
  expect(renewedToken?.exp).toBe(imposterToken.exp)
  expect(renewedToken?.auth_time).toBe(imposterToken.auth_time)
})
