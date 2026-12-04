import AuthToken from '../database/types/AuthToken'
import generateUID from '../generateUID'
import getKysely from '../postgres/getKysely'
import encodeAuthToken from '../utils/encodeAuthToken'
import {toEpochSeconds} from '../utils/epochTime'
import {sendPublic, signUp, subscribeToNotifications, toAuthCookie} from './common'

const SIGN_OUT_MUTATION = `
  mutation SignOut {
    signOut
  }
`

const VIEWER_QUERY = `
  query Viewer {
    viewer {
      id
    }
  }
`

const SIGN_OUT_WITH_KEEP_FLAG = `
  mutation SignOutWithKeepFlag($keepLiveSession: Boolean) {
    signOut(keepLiveSession: $keepLiveSession)
  }
`

const INVALIDATE_SESSIONS = `
  mutation SignOutEverywhere {
    invalidateSessions {
      user {
        id
      }
    }
  }
`

const NOTIFICATION_SUBSCRIPTION =
  'subscription SignOutNotifications { notificationSubscription { fieldName } }'

const CLEARED_COOKIE = '__Host-Http-authToken=;'

const getViewerId = async (cookie: string) =>
  (await sendPublic({query: VIEWER_QUERY, cookie})).data?.viewer?.id

const expectSignedOut = async (cookie: string) => {
  const viewer = await sendPublic({query: VIEWER_QUERY, cookie})
  expect(viewer.errors?.[0]?.extensions?.code).toBe('UNAUTHENTICATED')
}

const signInSamePerson = async (userId: string, teamId: string) => ({
  cookie: toAuthCookie(new AuthToken({sub: userId, tms: [teamId]})),
  userId
})

const endTabSessionThenSignInAgain = async (
  signInAgain: (userId: string, teamId: string) => Promise<{cookie: string; userId: string}>
) => {
  const {userId, teamId} = await signUp()
  const tabSessionToken = encodeAuthToken(new AuthToken({sub: userId, tms: [teamId]}))
  await sendPublic({query: SIGN_OUT_MUTATION, bearerToken: tabSessionToken})
  return signInAgain(userId, teamId)
}

test('Sign out clears cookie', async () => {
  const {cookie} = await signUp()

  const signOut = await sendPublic({
    query: SIGN_OUT_MUTATION,
    variables: {},
    cookie
  })

  expect(signOut).toMatchObject({
    cookie: expect.stringContaining('__Host-Http-authToken=;'),
    data: {
      signOut: true
    }
  })
})

test('Sign out only invalidates the signed-out session', async () => {
  const {userId, teamId} = await signUp()

  // Two separate tokens = two independent sessions (each gets its own jti via randomUUID)
  const session1Token = encodeAuthToken(new AuthToken({sub: userId, tms: [teamId]}))
  const session2Token = encodeAuthToken(new AuthToken({sub: userId, tms: [teamId]}))

  // Both sessions should work before sign out
  const [before1, before2] = await Promise.all([
    sendPublic({query: VIEWER_QUERY, bearerToken: session1Token}),
    sendPublic({query: VIEWER_QUERY, bearerToken: session2Token})
  ])
  expect(before1.data?.viewer?.id).toBe(userId)
  expect(before2.data?.viewer?.id).toBe(userId)

  // Sign out of session 1
  await sendPublic({query: SIGN_OUT_MUTATION, bearerToken: session1Token})

  // Session 1 should now be rejected
  const after1 = await sendPublic({query: VIEWER_QUERY, bearerToken: session1Token})
  expect(after1.errors?.[0]?.extensions?.code).toBe('UNAUTHENTICATED')

  // Session 2 should still work
  const after2 = await sendPublic({query: VIEWER_QUERY, bearerToken: session2Token})
  expect(after2.data?.viewer?.id).toBe(userId)
})

test.each([
  ['the same person', signInSamePerson],
  ['someone else', signUp]
])(
  'A tab whose session ended elsewhere leaves the live session the cookie holds, after %s signed in',
  async (_owner, signInAgain) => {
    const browserSession = await endTabSessionThenSignInAgain(signInAgain)

    const signOut = await sendPublic({
      query: SIGN_OUT_WITH_KEEP_FLAG,
      variables: {keepLiveSession: true},
      cookie: browserSession.cookie
    })

    expect(signOut).toMatchObject({data: {signOut: true}})
    expect(signOut.cookie).toBeUndefined()
    expect(await getViewerId(browserSession.cookie)).toBe(browserSession.userId)
  }
)

test.each([
  ['the same person', signInSamePerson],
  ['someone else', signUp]
])(
  'Sign out ends the live session the cookie holds and clears it, after %s signed in',
  async (_owner, signInAgain) => {
    const browserSession = await endTabSessionThenSignInAgain(signInAgain)

    const signOut = await sendPublic({
      query: SIGN_OUT_WITH_KEEP_FLAG,
      variables: {keepLiveSession: false},
      cookie: browserSession.cookie
    })

    expect(signOut).toMatchObject({data: {signOut: true}})
    expect(signOut.cookie).toContain(CLEARED_COOKIE)
    await expectSignedOut(browserSession.cookie)
  }
)

test.each([
  [
    'ended',
    async () => {
      const {userId, teamId} = await signUp()
      const endedSession = new AuthToken({sub: userId, tms: [teamId]})
      await sendPublic({query: SIGN_OUT_MUTATION, bearerToken: encodeAuthToken(endedSession)})
      return toAuthCookie(endedSession)
    }
  ],
  [
    'expired',
    async () => {
      const {userId, teamId} = await signUp()
      const expiredSession = new AuthToken({sub: userId, tms: [teamId]})
      const expiredToken = encodeAuthToken({
        ...expiredSession,
        exp: toEpochSeconds(new Date()) - 60
      })
      return `__Host-Http-authToken=${expiredToken}`
    }
  ],
  [
    'just past its expiry',
    async () => {
      const {userId, teamId} = await signUp()
      const justExpiredSession = new AuthToken({sub: userId, tms: [teamId]})
      const justExpiredToken = encodeAuthToken({
        ...justExpiredSession,
        exp: toEpochSeconds(new Date()) - 5
      })
      return `__Host-Http-authToken=${justExpiredToken}`
    }
  ],
  ['junk', async () => '__Host-Http-authToken=junk']
])('A tab whose session ended clears a cookie that is %s', async (_cookieState, getCookie) => {
  const signOut = await sendPublic({
    query: SIGN_OUT_WITH_KEEP_FLAG,
    variables: {keepLiveSession: true},
    cookie: await getCookie()
  })

  expect(signOut).toMatchObject({data: {signOut: true}})
  expect(signOut.cookie).toContain(CLEARED_COOKIE)
})

test.each([
  ['its role', (_staffId: string) => ({rol: 'impersonate' as const})],
  ['its actor', (staffId: string) => ({act: {sub: staffId}})]
])(
  'A tab whose session ended still ends and clears an impersonation the cookie holds, marked only by %s',
  async (_impersonationClaim, getImpersonationClaim) => {
    const [staff, customer] = await Promise.all([signUp(), signUp()])
    const impersonationCookie = toAuthCookie(
      new AuthToken({
        sub: customer.userId,
        tms: [customer.teamId],
        ...getImpersonationClaim(staff.userId)
      })
    )
    expect(await getViewerId(impersonationCookie)).toBe(customer.userId)

    const signOut = await sendPublic({
      query: SIGN_OUT_WITH_KEEP_FLAG,
      variables: {keepLiveSession: true},
      cookie: impersonationCookie
    })

    expect(signOut.cookie).toContain(CLEARED_COOKIE)
    await expectSignedOut(impersonationCookie)
  }
)

test.each([
  [
    'a removed account',
    async () => {
      const {userId, cookie} = await signUp()
      await getKysely()
        .updateTable('User')
        .set({isRemoved: true})
        .where('id', '=', userId)
        .execute()
      return cookie
    }
  ],
  [
    'an account that no longer exists',
    async () => toAuthCookie(new AuthToken({sub: `local|${generateUID()}`, tms: []}))
  ]
])(
  'A tab whose session ended still ends and clears the session of %s the cookie holds',
  async (_account, getCookie) => {
    const cookie = await getCookie()

    const signOut = await sendPublic({
      query: SIGN_OUT_WITH_KEEP_FLAG,
      variables: {keepLiveSession: true},
      cookie
    })

    expect(signOut.cookie).toContain(CLEARED_COOKIE)
    await expectSignedOut(cookie)
  }
)

test('Signing out everywhere from an older session signs out the tab of a newer one and clears its cookie', async () => {
  const {userId, teamId} = await signUp()
  const olderSession = new AuthToken({sub: userId, tms: [teamId]})
  const olderSessionToken = encodeAuthToken({
    ...olderSession,
    iat: olderSession.iat - 30,
    auth_time: olderSession.iat - 30
  })
  const newerSession = new AuthToken({sub: userId, tms: [teamId]})
  const newerSessionSocket = await subscribeToNotifications(
    encodeAuthToken(newerSession),
    NOTIFICATION_SUBSCRIPTION
  )
  const newerSessionSocketClose = new Promise<CloseEvent>((resolve) =>
    newerSessionSocket.socket.addEventListener('close', resolve)
  )

  const signOutEverywhere = await sendPublic({
    query: INVALIDATE_SESSIONS,
    bearerToken: olderSessionToken
  })
  expect(signOutEverywhere.errors).toBeUndefined()
  expect((await newerSessionSocketClose).code).toBe(4403)

  const newerSessionCookie = toAuthCookie(newerSession)
  const signOut = await sendPublic({
    query: SIGN_OUT_WITH_KEEP_FLAG,
    variables: {keepLiveSession: true},
    cookie: newerSessionCookie
  })

  expect(signOut.cookie).toContain(CLEARED_COOKIE)
  await expectSignedOut(newerSessionCookie)
})
