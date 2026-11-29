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

test('a new person sees no entries while the registry is empty', async () => {
  const {cookie} = await signUp()
  const res = await sendPublic({query: WHATS_NEW, cookie})
  expect(res.errors).toBeUndefined()
  expect(res.data.viewer.whatsNew).toEqual([])
})

test("an unrestricted users:read token can read What's new, like notifications", async () => {
  const {cookie} = await signUp()
  const bearerToken = await createToken(cookie, ['USERS_READ'], {
    grantedOrgIds: null,
    grantedTeamIds: null,
    grantedPageIds: null
  })
  const res = await sendPublic({query: WHATS_NEW, bearerToken})
  expect(res.errors).toBeUndefined()
  expect(res.data.viewer.whatsNew).toEqual([])
})

test("a token limited to a team cannot read What's new", async () => {
  const {cookie, teamId} = await signUp()
  const bearerToken = await createToken(cookie, ['USERS_READ'], {
    grantedOrgIds: [],
    grantedTeamIds: [teamId],
    grantedPageIds: null
  })
  const res = await sendPublic({query: WHATS_NEW, bearerToken})
  expect(res.errors?.[0]).toMatchObject(limitedToken)
})
