import faker from 'faker'
import createEmailVerification from '../email/createEmailVerification'
import getKysely from '../postgres/getKysely'
import {
  getTestDomain,
  getTestEmail,
  getUserTeams,
  sendIntranet,
  sendPublic,
  subscribeToNotifications
} from './common'
import {
  NEW_TEAMMATE_EVENTS,
  newTeamMemberOf,
  tokenFor,
  waitForSubscriptionPayload
} from './notificationFixtures'

const signUpVerified = async (email: string) => {
  const password = faker.internet.password()
  await sendPublic({
    query: `
      mutation SignUpWithPassword($email: ID!, $password: String!) {
        signUpWithPassword(email: $email, password: $password, params: "") {
          userId
        }
      }
    `,
    variables: {
      email,
      password
    }
  })
  // manually generate verification token so also the founder can be verified
  await createEmailVerification({email, password})

  const pg = getKysely()
  const verificationToken = (
    await pg
      .selectFrom('EmailVerification')
      .select('token')
      .where('email', '=', email)
      .executeTakeFirstOrThrow(() => new Error(`No verification token found for ${email}`))
  ).token

  const verifyEmail = await sendPublic({
    query: `
      mutation VerifyEmail($verificationToken: ID!) {
        verifyEmail(verificationToken: $verificationToken) {
          user {
            id
            tms
            organizations {
              id
            }
            teams {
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
    cookie: expect.any(String),
    data: {
      verifyEmail: {
        user: {
          id: expect.any(String)
        }
      }
    }
  })

  return {
    email,
    password,
    userId: verifyEmail.data.verifyEmail.user.id,
    user: verifyEmail.data.verifyEmail.user,
    cookie: verifyEmail.cookie
  }
}

// new users with a verified email at the domain join these teams
const enableAutoJoin = async (
  {orgId, teamIds, domain}: {orgId: string; teamIds: string[]; domain: string},
  cookie: string
) => {
  const autoJoin = await sendPublic({
    query: `
      mutation AutoJoin($teamIds: [ID!]!) {
        updateAutoJoin(teamIds: $teamIds, autoJoin: true) {
          __typename
        }
      }
    `,
    variables: {
      teamIds
    },
    cookie
  })
  expect(autoJoin).toMatchObject({
    data: {
      updateAutoJoin: {
        __typename: 'UpdateAutoJoinPayload'
      }
    }
  })

  const approveDomains = await sendIntranet({
    query: `
      mutation ApprovedDomains($orgId: ID!, $emailDomains: [String!]!) {
        addApprovedOrganizationDomains(orgId: $orgId, emailDomains: $emailDomains) {
          __typename
        }
      }
    `,
    variables: {
      orgId,
      emailDomains: [domain]
    }
  })
  expect(approveDomains).toMatchObject({
    data: {
      addApprovedOrganizationDomains: {
        __typename: 'AddApprovedOrganizationDomainsPayload'
      }
    }
  })
}

test('autoJoin on multiple teams does not create duplicate `OrganizationUser`s', async () => {
  const domain = getTestDomain('parabol.fun')

  const email = getTestEmail(domain)
  const {cookie, user, userId} = await signUpVerified(email)
  const orgId = user.organizations[0].id

  // set up 2nd teams for autoJoin
  await sendPublic({
    query: `
      mutation CreateTeam($orgId: ID!) {
        addTeam(newTeam: {
          name: "Mine",
          orgId: $orgId
        }) {
          team {
            id
          }
        }
      }
    `,
    variables: {
      orgId
    },
    cookie
  })

  const teamIds = (await getUserTeams(userId)).map(({id}) => id)
  await enableAutoJoin({orgId, teamIds, domain}, cookie)

  // sign up a new user with same domain and check number of `OrganizationUser`s
  const newEmail = getTestEmail(domain)
  const {user: newUser} = await signUpVerified(newEmail)

  expect(newUser.tms).toEqual(expect.arrayContaining(teamIds))
  expect(newUser.organizations).toMatchObject([
    {
      id: orgId
    }
  ])
})

test('a new user who auto-joins a team is announced to their teammates', async () => {
  const domain = getTestDomain('parabol.fun')
  const {cookie, user, userId} = await signUpVerified(getTestEmail(domain))
  const orgId = user.organizations[0].id
  const teamId = user.teams[0].id
  await enableAutoJoin({orgId, teamIds: [teamId], domain}, cookie)
  const teammateSocket = await subscribeToNotifications(await tokenFor(userId), NEW_TEAMMATE_EVENTS)

  const {userId: newUserId} = await signUpVerified(getTestEmail(domain))

  expect(
    await waitForSubscriptionPayload(
      teammateSocket.waitFor,
      'teamSubscription',
      'AcceptTeamInvitationPayload'
    )
  ).toEqual({
    teamMember: newTeamMemberOf(teamId, newUserId),
    team: {id: teamId, name: expect.any(String), sortOrder: expect.any(String)}
  })
  teammateSocket.socket.close()
})
