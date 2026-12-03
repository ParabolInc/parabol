import getKysely from '../postgres/getKysely'
import {sendIntranet, sendPublic, signUp} from './common'

const DELETE_USER_MUTATION = `
  mutation DeleteUser($userId: ID, $email: ID) {
    deleteUser(userId: $userId, email: $email) {
      user {
        id
      }
    }
  }
`

test('Delete user by admin invalidates their JWT', async () => {
  const {email, cookie} = await signUp()

  await sendIntranet({
    query: DELETE_USER_MUTATION,
    variables: {email}
  })

  // Old cookie should no longer work for authenticated operations
  const afterResult = await sendPublic({
    query: `query { viewer { id } }`,
    cookie
  })
  expect(afterResult.errors).toBeDefined()
  expect(afterResult.errors[0]?.extensions?.code).toBe('UNAUTHENTICATED')
})

test('User deleting themselves invalidates their JWT', async () => {
  const {userId, cookie} = await signUp()

  await sendPublic({
    query: DELETE_USER_MUTATION,
    variables: {userId},
    cookie
  })

  // Old cookie should no longer work
  const afterResult = await sendPublic({
    query: `query { viewer { id } }`,
    cookie
  })
  expect(afterResult.errors).toBeDefined()
  expect(afterResult.errors[0]?.extensions?.code).toBe('UNAUTHENTICATED')
})

test('Delete user', async () => {
  const {email, userId} = await signUp()

  const deleteUser = await sendIntranet({
    query: DELETE_USER_MUTATION,
    variables: {
      email
    }
  })

  expect(deleteUser).toMatchObject({
    data: {
      deleteUser: {
        user: {id: userId}
      }
    }
  })

  const user = await sendIntranet({
    query: `
      query User($userId: ID!) {
        user(userId: $userId) {
          id
          isRemoved
          email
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
        isRemoved: true,
        email: expect.not.stringMatching(email)
      }
    }
  })
}, 40000)

test('Deleting a user ends their integration logins on the teams they were on', async () => {
  const {email, userId, teamId} = await signUp()
  const pg = getKysely()
  // scoped to this user's own team, so no other test races to create the same provider
  const {id: providerId} = await pg
    .insertInto('IntegrationProvider')
    .values({
      service: 'github',
      authStrategy: 'oauth2',
      scope: 'team',
      teamId,
      clientId: 'test-client',
      clientSecret: 'test-secret',
      serverBaseUrl: 'https://github.com'
    })
    .returning('id')
    .executeTakeFirstOrThrow()
  await pg
    .insertInto('TeamMemberIntegrationAuth')
    .values({
      userId,
      teamId,
      providerId,
      service: 'github',
      isActive: true,
      accessToken: 'test-token',
      providerUserId: `github-${userId}`
    })
    .execute()

  await sendIntranet({query: DELETE_USER_MUTATION, variables: {email}})

  const integrationLogins = await pg
    .selectFrom('TeamMemberIntegrationAuth')
    .select('isActive')
    .where('userId', '=', userId)
    .where('teamId', '=', teamId)
    .execute()
  expect(integrationLogins).toEqual([{isActive: false}])
})
