import getKysely from '../postgres/getKysely'
import {sendPublic, signUp} from './common'

afterAll(async () => {
  await getKysely().destroy()
})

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

const WHATS_NEW = `
  query WhatsNewList {
    viewer {
      whatsNew {
        id
        title
        createdAt
        expiresAt
        readAt
        media {
          url
          label
        }
      }
    }
  }
`

const MARK_READ = `
  mutation MarkWhatsNewRead($entryId: ID!) {
    markWhatsNewRead(entryId: $entryId) {
      whatsNewEntry {
        id
        readAt
      }
      user {
        id
      }
    }
  }
`

const limitedToken = {
  message: 'This access token is limited to specific organizations, teams or pages',
  extensions: {code: 'FORBIDDEN'}
}

type Grants = {
  grantedOrgIds: string[] | null
  grantedTeamIds: string[] | null
  grantedPageIds: string[] | null
}

const createToken = async (cookie: string, scopes: string[], grants: Grants) => {
  const res = await sendPublic({
    query: CREATE_PERSONAL_ACCESS_TOKEN,
    variables: {
      name: 'what is new',
      scopes,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      ...grants
    },
    cookie
  })
  expect(res.errors).toBeUndefined()
  return res.data.createPersonalAccessToken.token as string
}

let viewer: Awaited<ReturnType<typeof signUp>>
beforeAll(async () => {
  viewer = await signUp()
})

test('a new person has read none of the entries they see', async () => {
  const {cookie} = viewer
  const res = await sendPublic({query: WHATS_NEW, cookie})
  expect(res.errors).toBeUndefined()
  const entries: {readAt: string | null}[] = res.data.viewer.whatsNew
  expect(Array.isArray(entries)).toBe(true)
  for (const {readAt} of entries) {
    expect(readAt).toBeNull()
  }
})

test("an unrestricted users:read token can read What's new, like notifications", async () => {
  const {cookie} = viewer
  const bearerToken = await createToken(cookie, ['USERS_READ'], {
    grantedOrgIds: null,
    grantedTeamIds: null,
    grantedPageIds: null
  })
  const res = await sendPublic({query: WHATS_NEW, bearerToken})
  expect(res.errors).toBeUndefined()
  expect(Array.isArray(res.data.viewer.whatsNew)).toBe(true)
})

test("a token limited to a team cannot read What's new", async () => {
  const {cookie, teamId} = viewer
  const bearerToken = await createToken(cookie, ['USERS_READ'], {
    grantedOrgIds: [],
    grantedTeamIds: [teamId],
    grantedPageIds: null
  })
  const res = await sendPublic({query: WHATS_NEW, bearerToken})
  expect(res.errors?.[0]).toMatchObject(limitedToken)
})

test('marking an entry the viewer cannot see is NOT_FOUND and writes nothing', async () => {
  const {cookie, userId} = viewer
  const res = await sendPublic({
    query: MARK_READ,
    variables: {entryId: 'WhatsNew:noSuchEntry'},
    cookie
  })
  expect(res.errors?.[0]?.extensions?.code).toBe('NOT_FOUND')
  expect(
    await getKysely()
      .selectFrom('WhatsNewRead')
      .select('entryId')
      .where('userId', '=', userId)
      .execute()
  ).toEqual([])
})

test('a token limited to a team cannot mark entries read', async () => {
  const {cookie, teamId} = viewer
  const bearerToken = await createToken(cookie, ['USERS_READ', 'USERS_WRITE'], {
    grantedOrgIds: [],
    grantedTeamIds: [teamId],
    grantedPageIds: null
  })
  const res = await sendPublic({
    query: MARK_READ,
    variables: {entryId: 'WhatsNew:noSuchEntry'},
    bearerToken
  })
  expect(res.errors?.[0]).toMatchObject(limitedToken)
})

test('a token without users:write cannot mark entries read', async () => {
  const {cookie} = viewer
  const bearerToken = await createToken(cookie, ['USERS_READ'], {
    grantedOrgIds: null,
    grantedTeamIds: null,
    grantedPageIds: null
  })
  const res = await sendPublic({
    query: MARK_READ,
    variables: {entryId: 'WhatsNew:noSuchEntry'},
    bearerToken
  })
  expect(res.errors?.[0]?.extensions?.code).toBe('FORBIDDEN')
})
