import {HocuspocusProvider, HocuspocusProviderWebsocket} from '@hocuspocus/provider'
import base64url from 'base64url'
import bcrypt from 'bcryptjs'
import crypto from 'crypto'
import faker from 'faker'
import {sql} from 'kysely'
import TeamMemberId from 'parabol-client/shared/gqlIds/TeamMemberId'
import {Threshold} from 'parabol-client/types/constEnums'
import {Doc} from 'yjs'
import AuthToken from '../database/types/AuthToken'
import generateUID from '../generateUID'
import getKysely from '../postgres/getKysely'
import type {Integrationproviderserviceenum} from '../postgres/types/pg'
import encodeAuthToken from '../utils/encodeAuthToken'

export const toAuthCookie = (authToken: AuthToken) =>
  `__Host-Http-authToken=${encodeAuthToken(authToken)}`

export const HOST =
  process.env.HOST === 'localhost' ? `localhost:${process.env.PORT}` : process.env.HOST!
export const PROTOCOL = process.env.PROTO || 'http'
export const WS_PROTOCOL = PROTOCOL === 'https' ? 'wss' : 'ws'

export async function sendIntranet(req: {query: string; variables?: Record<string, any>}) {
  // getUserId looks out to make sure aGhostUser is not used, so we use the other userId that is available
  const authToken = encodeAuthToken(new AuthToken({sub: 'parabolAIUser', tms: [], rol: 'su'}))

  const response = await fetch(`${PROTOCOL}://${HOST}/graphql`, {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      authorization: `Bearer ${authToken}`
    },
    body: JSON.stringify({
      query: req.query,
      variables: req.variables
    })
  })
  return response.json()
}

export const applyOrganizationFeatureFlag = (flagName: string, orgIds: string[]) =>
  sendIntranet({
    query: `
      mutation ApplyFlag($flagName: String!, $orgIds: [ID!]) {
        applyFeatureFlag(flagName: $flagName, subjects: {orgIds: $orgIds}) {
          organizations {
            id
          }
        }
      }
    `,
    variables: {flagName, orgIds}
  })

const PROCESS_RECURRENCE = `
  mutation {
    processRecurrence {
      meetingsStarted
      meetingsEnded
    }
  }
`

// processRecurrence refuses to run while another call holds its lock, e.g. one from a suite running in parallel
export const processRecurrence = async () => {
  let res = await sendIntranet({query: PROCESS_RECURRENCE})
  while (res.errors?.[0]?.message === 'Mutation processRecurrence is already running') {
    await new Promise((resolve) => setTimeout(resolve, 100))
    res = await sendIntranet({query: PROCESS_RECURRENCE})
  }
  return res
}

const persistFunction = (text: string) => {
  const hasher = crypto.createHash('md5')
  hasher.update(text)
  const unsafeId = hasher.digest('base64')
  const safeId = base64url.fromBase64(unsafeId)
  const prefix = text[0]
  const id = `${prefix}_${safeId}`
  return id
}

const persistedDocIdsByQuery = new Map<string, Promise<string>>()

const insertPersistedQuery = async (query: string) => {
  const id = persistFunction(query.trim())
  await getKysely()
    .insertInto('QueryMap')
    .values({id, query, createdAt: new Date()})
    .onConflict((oc) => oc.doNothing())
    .execute()
  return id
}

export const persistQuery = (query: string) => {
  const persistedDocId = persistedDocIdsByQuery.get(query)
  if (persistedDocId) return persistedDocId
  const docIdPromise = insertPersistedQuery(query).catch((error) => {
    persistedDocIdsByQuery.delete(query)
    throw error
  })
  persistedDocIdsByQuery.set(query, docIdPromise)
  return docIdPromise
}

const SYNC_DEADLINE_MS = 3000

export async function sendTipTap<T>(
  {cookie, pageId}: {cookie: string; pageId: string},
  cb: (doc: Doc) => Promise<T>
) {
  // The browser would normally set the cookie. The WebSocket API however does not allow to set custom headers
  const token = cookie.split('__Host-Http-authToken=')[1]?.split(';')[0]
  const socket = new HocuspocusProviderWebsocket({
    url: `${WS_PROTOCOL}://${HOST}/yjs?token=${token}`
  })
  const doc = new Doc()
  // update the URL to match the title
  const provider = new HocuspocusProvider({
    websocketProvider: socket,
    name: pageId,
    document: doc
  })
  provider.attach()
  return new Promise<T>((resolve, reject) => {
    const syncTimer = setTimeout(() => {
      closeConnection()
      reject(new Error(`Page ${pageId} did not sync within ${SYNC_DEADLINE_MS}ms`))
    }, SYNC_DEADLINE_MS)
    const closeConnection = () => {
      clearTimeout(syncTimer)
      socket.destroy()
      provider.destroy()
    }
    provider.on('authenticationFailed', ({reason}: {reason: string}) => {
      closeConnection()
      reject(new Error(`Page connection refused: ${reason}`))
    })
    provider.on('synced', async () => {
      clearTimeout(syncTimer)
      try {
        resolve(await cb(provider.document))
      } catch (error) {
        reject(error)
      } finally {
        closeConnection()
      }
    })
  })
}
const toFormData = (operations: string, uploadables: Record<string, File>) => {
  const formData = new FormData()
  formData.append('operations', operations)
  const map: Record<string, string[]> = {}
  Object.entries(uploadables).forEach(([key, file], idx) => {
    map[idx] = [`variables.${key}`]
    formData.append(String(idx), file)
  })
  formData.append('map', JSON.stringify(map))
  return formData
}

export async function sendPublic(req: {
  query: string
  variables?: Record<string, any>
  cookie?: string
  bearerToken?: string
  uploadables?: Record<string, File>
}) {
  const cookie = req.cookie ?? ''
  const authorization = req.bearerToken ? `Bearer ${req.bearerToken}` : ''
  const {query, variables, uploadables} = req
  // the production build doesn't allow ad-hoc queries, so persist it

  const docId = await persistQuery(query)
  const operations = JSON.stringify({
    docId,
    variables
  })
  const response = await fetch(`${PROTOCOL}://${HOST}/graphql`, {
    method: 'POST',
    headers: {
      accept: 'application/json',
      ...(!uploadables && {'content-type': 'application/json'}),
      authorization,
      cookie
    },
    body: uploadables ? toFormData(operations, uploadables) : operations
  })

  const authCookie = response.headers.get('set-cookie')
  const body = await response.json()
  // add the cookie directly on the body for convenience in tests
  return {
    ...body,
    ...(authCookie ? {cookie: authCookie} : {})
  }
}

export const getMeetingSettingsId = async (
  auth: {cookie?: string; bearerToken?: string},
  teamId: string,
  meetingType: 'retrospective' | 'teamPrompt'
) => {
  const res = await sendPublic({
    query: `
      query MeetingSettingsId($teamId: ID!, $meetingType: MeetingTypeEnum!) {
        viewer {
          team(teamId: $teamId) {
            meetingSettings(meetingType: $meetingType) {
              id
            }
          }
        }
      }
    `,
    variables: {teamId, meetingType},
    ...auth
  })
  return res.data.viewer.team.meetingSettings.id as string
}

export const ADD_ORG = `
  mutation AddOrg($newTeam: NewTeamInput!, $orgName: String!) {
    addOrg(newTeam: $newTeam, orgName: $orgName) {
      team {
        id
        orgId
      }
    }
  }
`

export const addOrg = async (cookie: string) => {
  const added = await sendPublic({
    query: ADD_ORG,
    variables: {
      newTeam: {name: `Team ${generateUID()}`, orgId: '', isPublic: false},
      orgName: `Org ${generateUID()}`
    },
    cookie
  })
  const {id: teamId, orgId} = added.data.addOrg.team
  return {teamId: teamId as string, orgId: orgId as string}
}

export const SIGNUP_WITH_PASSWORD_MUTATION = `
  mutation SignUpWithPasswordMutation(
    $email: ID!
    $password: String!
    $invitationToken: ID
    $pseudoId: ID
    $params: String!
  ) {
    signUpWithPassword(email: $email, password: $password, invitationToken: $invitationToken, pseudoId: $pseudoId, params: $params) {
      user {
        tms
        id
        email
        picture
        preferredName
        createdAt
        teams {
          id
        }
        organizations {
          id
        }
      }
    }
  }
`

// Test DBs are never truncated between runs, so every generated email/domain must be unique
// across all runs & parallel workers, or signUp fails with "User already exists"
const uniqueToken = () => crypto.randomBytes(8).toString('hex')

export const getTestDomain = (suffix = faker.internet.domainSuffix()) =>
  `${faker.internet.domainWord()}-${uniqueToken()}.${suffix}`.toLowerCase()

export const getTestEmail = (domain?: string) => {
  const base = domain ? `${faker.internet.userName()}@${domain}` : faker.internet.email()
  const [localPart, emailDomain] = base.toLowerCase().split('@')
  return `${localPart}-${uniqueToken()}@${emailDomain}`
}

const completeEmailVerification = async (
  email: string,
  password: string,
  verificationToken: string
) => {
  const verifyEmail = await sendPublic({
    query: `
      mutation VerifyEmailMutation(
        $verificationToken: ID!
      ) {
        verifyEmail(verificationToken: $verificationToken) {
          user {
            tms
            id
            email
            picture
            preferredName
            createdAt
            teams {
              id
            }
            organizations {
              id
            }
          }
        }
      }
    `,
    variables: {
      verificationToken
    }
  })

  expect(verifyEmail).toMatchObject({
    cookie: expect.anything(),
    data: {
      verifyEmail: {
        user: {
          id: expect.anything(),
          email
        }
      }
    }
  })

  const {data, cookie} = verifyEmail
  const {user} = data.verifyEmail
  const {id: userId, teams, organizations} = user
  const teamId = teams[0]!.id
  const orgId = organizations[0]!.id
  return {
    userId,
    email,
    password,
    teamId,
    orgId,
    cookie
  }
}

export const signUpWithPasswordMutation = async (emailInput: string) => {
  //FIXME #1402 email addresses are case sensitive
  const email = emailInput.toLowerCase()

  const password = faker.internet.password()
  const signUp = await sendPublic({
    query: SIGNUP_WITH_PASSWORD_MUTATION,
    variables: {
      email,
      password,
      pseudoId: null,
      invitationToken: null,
      params: ''
    }
  })

  expect(signUp).toMatchObject({
    data: null,
    errors: [{extensions: {code: 'EMAIL_VERIFICATION_REQUIRED'}}]
  })

  const pg = getKysely()
  await pg.deleteFrom('FailedAuthRequest').where('email', '=', email).execute()
  const verification = await pg
    .selectFrom('EmailVerification')
    .selectAll()
    .where('email', '=', email)
    .where('expiration', '>', new Date())
    .executeTakeFirst()

  return completeEmailVerification(email, password, verification!.token)
}

// The signUpWithPassword mutation hashes at Security.SALT_ROUNDS, ~250ms of server CPU per user.
// Seeding the verification with a cheap hash keeps hundreds of signups from dominating the run;
// signUpWithPasswordMutation covers the real mutation
const TEST_SALT_ROUNDS = 4

export const signUpWithEmail = async (emailInput: string) => {
  //FIXME #1402 email addresses are case sensitive
  const email = emailInput.toLowerCase()
  const password = faker.internet.password()
  const verificationToken = crypto.randomBytes(48).toString('base64url')
  await getKysely()
    .insertInto('EmailVerification')
    .values({
      email,
      token: verificationToken,
      hashedPassword: await bcrypt.hash(password, TEST_SALT_ROUNDS),
      expiration: new Date(Date.now() + Threshold.EMAIL_VERIFICATION_LIFESPAN)
    })
    .execute()
  return completeEmailVerification(email, password, verificationToken)
}

export const signUp = async () => {
  return signUpWithEmail(getTestEmail())
}

export const createRemovedUser = async (email: string, password?: string) => {
  const userId = `local|${uniqueToken()}`
  const identities = password
    ? [
        {
          id: `${userId}:LOCAL`,
          type: 'LOCAL',
          hashedPassword: await bcrypt.hash(password, TEST_SALT_ROUNDS),
          isEmailVerified: true
        }
      ]
    : []
  await getKysely()
    .insertInto('User')
    .values({
      id: userId,
      email,
      picture: 'https://example.com/pic.png',
      preferredName: 'Removed User',
      identities: identities.map((identity) => JSON.stringify(identity)),
      isRemoved: true,
      reasonRemoved: 'Deleted via SCIM'
    })
    .execute()
  return userId
}

const CREATE_PERSONAL_ACCESS_TOKEN = `
  mutation CreatePersonalAccessToken(
    $name: String!
    $scopes: [OAuthScopeEnum!]!
    $expiresAt: DateTime!
    $grantedOrgIds: [ID!]
    $grantedTeamIds: [ID!]
    $grantedPageIds: [ID!]
  ) {
    createPersonalAccessToken(
      name: $name
      scopes: $scopes
      expiresAt: $expiresAt
      grantedOrgIds: $grantedOrgIds
      grantedTeamIds: $grantedTeamIds
      grantedPageIds: $grantedPageIds
    ) {
      token
    }
  }
`

export type PersonalAccessTokenGrants = {
  grantedOrgIds: string[] | null
  grantedTeamIds: string[] | null
  grantedPageIds: string[] | null
}

export const createPatBearerToken = async (
  cookie: string,
  scopes: string[],
  grants: PersonalAccessTokenGrants
) => {
  const res = await sendPublic({
    query: CREATE_PERSONAL_ACCESS_TOKEN,
    variables: {
      name: 'test token',
      scopes,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      ...grants
    },
    cookie
  })
  expect(res.errors).toBeUndefined()
  return res.data.createPersonalAccessToken.token as string
}

export const acceptTeamInvitation = async <Invitee extends {cookie: string; email: string}>(
  teamId: string,
  invitee: Invitee
) => {
  const {token} = await getKysely()
    .selectFrom('TeamInvitation')
    .select('token')
    .where('email', '=', invitee.email)
    .where('teamId', '=', teamId)
    .executeTakeFirstOrThrow()
  const accepted = await sendPublic({
    query: `
      mutation AcceptTeamInvitation($invitationToken: ID!) {
        acceptTeamInvitation(invitationToken: $invitationToken) {
          team {
            id
          }
        }
      }
    `,
    variables: {invitationToken: token},
    cookie: invitee.cookie
  })
  expect(accepted.errors).toBeUndefined()
  const authToken = accepted.cookie.split('__Host-Http-authToken=')[1].split(';')[0]
  return {...invitee, cookie: `__Host-Http-authToken=${authToken}`}
}

export const getOrgMembership = async (userId: string, orgId: string) => {
  const pg = getKysely()
  const [organizationUser, teamMembers] = await Promise.all([
    pg
      .selectFrom('OrganizationUser')
      .select('id')
      .where('userId', '=', userId)
      .where('orgId', '=', orgId)
      .where('removedAt', 'is', null)
      .executeTakeFirst(),
    pg
      .selectFrom('TeamMember')
      .innerJoin('Team', 'Team.id', 'TeamMember.teamId')
      .select('TeamMember.teamId')
      .where('TeamMember.userId', '=', userId)
      .where('TeamMember.isNotRemoved', '=', true)
      .where('Team.orgId', '=', orgId)
      .orderBy('TeamMember.createdAt')
      .execute()
  ])
  return {isOnOrg: !!organizationUser, teamIds: teamMembers.map(({teamId}) => teamId)}
}

const authTokenFor = async (userId: string) => {
  const teamMembers = await getKysely()
    .selectFrom('TeamMember')
    .select('teamId')
    .where('userId', '=', userId)
    .where('isNotRemoved', '=', true)
    .execute()
  return encodeAuthToken(new AuthToken({sub: userId, tms: teamMembers.map(({teamId}) => teamId)}))
}

export const addTeammate = async (teamId: string) => {
  const teammate = await signUp()
  await getKysely()
    .insertInto('TeamMember')
    .values({
      id: TeamMemberId.join(teamId, teammate.userId),
      teamId,
      userId: teammate.userId,
      isLead: false
    })
    .execute()
  return {...teammate, bearerToken: await authTokenFor(teammate.userId)}
}

export const connectIntegration = async (
  userId: string,
  provider: {service: Integrationproviderserviceenum; serverBaseUrl: string}
) => {
  const {service, serverBaseUrl} = provider
  const pg = getKysely()
  const existingProvider = await pg
    .selectFrom('IntegrationProvider')
    .select('id')
    .where('service', '=', service)
    .where('isActive', '=', true)
    .executeTakeFirst()
  const providerId =
    existingProvider?.id ??
    (
      await pg
        .insertInto('IntegrationProvider')
        .values({
          service,
          authStrategy: 'oauth2',
          scope: 'global',
          clientId: 'test-client',
          clientSecret: 'test-secret',
          serverBaseUrl
        })
        .returning('id')
        .executeTakeFirstOrThrow()
    ).id
  await pg
    .insertInto('Integration')
    .values({
      userId,
      providerId,
      service,
      isDefault: true,
      accessToken: 'test-token',
      providerUserId: `${service}-${userId}`
    })
    .execute()
  return providerId
}

export const createOrgAdmin = async (email: string) => {
  const {userId, cookie, orgId} = await signUpWithEmail(email)
  const promoteToOrgAdmin = await sendIntranet({
    query: `
      mutation SetOrgUserRoleMutation($orgId: ID!, $userId: ID!, $role: OrgUserRole) {
        setOrgUserRole(orgId: $orgId, userId: $userId, role: $role) {
          __typename
        }
      }
    `,
    variables: {
      orgId,
      userId,
      role: 'ORG_ADMIN'
    }
  })

  expect(promoteToOrgAdmin).toMatchObject({
    data: {
      setOrgUserRole: {
        __typename: 'SetOrgUserRolePayload'
      }
    }
  })

  return {cookie, orgId, userId}
}

const CREATE_PAGE = `
  mutation CreatePage($teamId: ID) {
    createPage(teamId: $teamId) {
      page {
        id
      }
    }
  }
`

export const createPage = async (cookie: string, teamId?: string) => {
  const res = await sendPublic({query: CREATE_PAGE, variables: {teamId}, cookie})
  expect(res.errors).toBeUndefined()
  return res.data.createPage.page.id as string
}

const PAGE_CONTENT = `
  query PageContent($pageId: ID!, $format: PageContentFormatEnum!) {
    public {
      page(pageId: $pageId) {
        content(format: $format)
      }
    }
  }
`

export const readPageContent = async (
  auth: {cookie?: string; bearerToken?: string},
  pageId: string,
  format = 'markdown'
) => {
  const res = await sendPublic({query: PAGE_CONTENT, variables: {pageId, format}, ...auth})
  return res.data?.public?.page?.content as string | null | undefined
}

export const waitUntil = async (isDone: () => boolean | Promise<boolean>, deadlineMs = 2500) => {
  const deadline = Date.now() + deadlineMs
  while (Date.now() < deadline) {
    if (await isDone()) return
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  if (await isDone()) return
  throw new Error(`Timed out after ${deadlineMs}ms waiting for the condition`)
}

export const getUserTeams = async (userId: string) => {
  const user = await sendIntranet({
    query: `
      query User($userId: ID!) {
        user(userId: $userId) {
          id
          teams {
            id
          }
        }
      }
    `,
    variables: {
      userId
    }
  })

  expect(user).toMatchObject({
    data: {
      user: {
        id: userId,
        teams: expect.arrayContaining([
          {
            id: expect.anything()
          }
        ])
      }
    }
  })
  return user.data.user.teams as [{id: string}, ...{id: string}[]]
}

export const getUserOrgs = async (userId: string) => {
  const user = await sendIntranet({
    query: `
      query User($userId: ID!) {
        user(userId: $userId) {
          id
          organizations {
            id
          }
        }
      }
    `,
    variables: {
      userId
    }
  })

  expect(user).toMatchObject({
    data: {
      user: {
        id: userId,
        organizations: expect.arrayContaining([
          {
            id: expect.anything()
          }
        ])
      }
    }
  })
  return user.data.user.organizations as [{id: string}, ...{id: string}[]]
}

export const createPGTables = async (...tables: string[]) => {
  const pg = getKysely()
  await Promise.all(
    tables.map(async (table) => {
      return sql`
      CREATE TABLE IF NOT EXISTS ${sql.table(table)} (like "public".${sql.table(table)} including ALL)`.execute(
        pg
      )
    })
  )
  await truncatePGTables(...tables)
}

export const truncatePGTables = async (...tables: string[]) => {
  const pg = getKysely()
  await Promise.all(
    tables.map(async (table) => {
      return sql`TRUNCATE TABLE ${sql.table(table)} CASCADE`.execute(pg)
    })
  )
}

// node's WebSocket can send a cookie with the upgrade, like a browser does, but the DOM's types leave that option out
export const CookieWebSocket = WebSocket as unknown as new (
  url: string,
  options: {protocols?: string; headers: Record<string, string>}
) => WebSocket

export const getSocketToken = (cookie: string) =>
  cookie.split('__Host-Http-authToken=')[1]!.split(';')[0]!

type SocketMessage = {type: string; id?: string; payload?: any}

export const openGraphQLSocket = async (token: string) => {
  const socket = new CookieWebSocket(`${WS_PROTOCOL}://${HOST}/`, {
    protocols: 'graphql-transport-ws',
    headers: {cookie: `__Host-Http-authToken=${token}`}
  })
  const messages: SocketMessage[] = []
  const listeners: (() => void)[] = []
  socket.addEventListener('message', (event) => {
    messages.push(JSON.parse(String(event.data)))
    listeners.forEach((listener) => listener())
  })
  const waitFor = (predicate: (message: SocketMessage) => boolean) =>
    new Promise<SocketMessage>((resolve) => {
      const check = () => {
        const message = messages.find(predicate)
        if (message) resolve(message)
      }
      listeners.push(check)
      check()
    })
  await new Promise((resolve) => socket.addEventListener('open', resolve))
  socket.send(JSON.stringify({type: 'connection_init'}))
  await waitFor(({type}) => type === 'connection_ack')
  return {socket, waitFor, messages}
}

export const subscribeToNotifications = async (token: string, query: string) => {
  const docId = await persistQuery(query)
  const {socket, waitFor, messages} = await openGraphQLSocket(token)
  socket.send(
    JSON.stringify({
      id: '1',
      type: 'subscribe',
      payload: {query: '', docId, extensions: {ackId: 'listening'}}
    })
  )
  await waitFor(({type, payload}) => type === 'ping' && payload?.ackId === 'listening')
  return {socket, waitFor, messages}
}

export const sendOverSocket = async (
  {socket, waitFor}: Awaited<ReturnType<typeof subscribeToNotifications>>,
  query: string,
  variables?: Record<string, any>
) => {
  const docId = await persistQuery(query)
  const operationId = crypto.randomUUID()
  socket.send(
    JSON.stringify({id: operationId, type: 'subscribe', payload: {query: '', docId, variables}})
  )
  const {payload} = await waitFor(({id, type}) => id === operationId && type === 'next')
  return payload
}
