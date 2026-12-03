import MeetingMemberId from 'parabol-client/shared/gqlIds/MeetingMemberId'
import getKysely from '../postgres/getKysely'
import getPg, {closePg} from '../postgres/getPg'
import {addTeammate, getUserTeams, sendPublic, signUp, subscribeToNotifications} from './common'

const setDisableAnonymity = async (
  settingsId: string,
  disableAnonymity: boolean,
  cookie: string
) => {
  const setSettings = await sendPublic({
    query: `
      mutation SetMeetingSettingsMutation(
        $settingsId: ID!
        $disableAnonymity: Boolean
      ) {
        setMeetingSettings(
          settingsId: $settingsId
          disableAnonymity: $disableAnonymity
        ) {
          settings {
            ... on RetrospectiveMeetingSettings {
              disableAnonymity
            }
          }
        }
      }
    `,
    variables: {
      settingsId,
      disableAnonymity
    },
    cookie
  })

  expect(setSettings.data.setMeetingSettings.settings.disableAnonymity).toEqual(disableAnonymity)
}

const getMeetingSettings = async (teamId: string, cookie: string) => {
  const viewerQuery = await sendPublic({
    query: `
      query MeetingSettingsQuery($teamId: ID!) {
        viewer {
          team(teamId: $teamId) {
            meetingSettings(meetingType: retrospective) {
              id
              ... on RetrospectiveMeetingSettings {
                disableAnonymity
              }
            }
          }
        }
      }
    `,
    variables: {
      teamId
    },
    cookie
  })
  const meetingSettings = viewerQuery.data.viewer.team.meetingSettings
  return meetingSettings
}

const startRetro = async (teamId: string, cookie: string) => {
  const startRetroQuery = await sendPublic({
    query: `
      mutation StartRetrospectiveMutation($teamId: ID!) {
        startRetrospective(teamId: $teamId) {
          meeting {
            id
            totalVotes
            phases {
              ... on ReflectPhase {
                reflectPrompts {
                  id
                }
              }
            }
          }
        }
      }
    `,
    variables: {
      teamId
    },
    cookie
  })
  const meeting = startRetroQuery.data.startRetrospective.meeting as {
    id: string
    totalVotes: number
    phases: {
      reflectPrompts: [{id: string}]
    }[]
  }
  return meeting
}

const addReflection = async (meetingId: string, promptId: string, cookie: string) => {
  const addReflection = await sendPublic({
    query: `
      mutation CreateReflectionMutation($input: CreateReflectionInput!) {
        createReflection(input: $input) {
          reflectionGroup {
            id
            reflections {
              creatorId
              creator {
                id
              }
            }
          }
        }
      }
    `,
    variables: {
      input: {
        content: JSON.stringify({
          type: 'doc',
          content: [{type: 'paragraph', content: [{type: 'text', text: 'Test'}]}]
        }),
        meetingId: meetingId,
        promptId: promptId,
        sortOrder: 0
      }
    },
    cookie
  })

  const reflection = addReflection.data.createReflection.reflectionGroup.reflections[0]
  return reflection
}

const joinMeeting = async (meetingId: string, bearerToken: string) => {
  const joinResponse = await sendPublic({
    query: `
      mutation JoinMeetingMutation($meetingId: ID!) {
        joinMeeting(meetingId: $meetingId) {
          meetingId
        }
      }
    `,
    variables: {meetingId},
    bearerToken
  })
  expect(joinResponse.errors).toBeUndefined()
}

const startRetroWithTeammates = async () => {
  const facilitator = await signUp()
  const {teamId, cookie} = facilitator
  const [firstTeammate, secondTeammate] = await Promise.all([
    addTeammate(teamId),
    addTeammate(teamId)
  ])
  const {id: meetingId, totalVotes, phases} = await startRetro(teamId, cookie)
  const reflectPrompts = phases.find(({reflectPrompts}) => !!reflectPrompts)!.reflectPrompts
  await addReflection(meetingId, reflectPrompts[0].id, cookie)
  const {id: reflectionGroupId} = await getKysely()
    .selectFrom('RetroReflectionGroup')
    .select('id')
    .where('meetingId', '=', meetingId)
    .executeTakeFirstOrThrow()
  // join in the opposite order to their ids, so the members aren't already sorted by chance
  const [voter, teammate] =
    firstTeammate.userId < secondTeammate.userId
      ? [firstTeammate, secondTeammate]
      : [secondTeammate, firstTeammate]
  await joinMeeting(meetingId, teammate.bearerToken)
  await joinMeeting(meetingId, voter.bearerToken)
  return {facilitator, voter, teammate, meetingId, reflectionGroupId, totalVotes}
}

const VOTE_PAYLOAD_FIELDS = `
  meeting {
    votesRemaining
  }
  meetingMember {
    id
    votesRemaining
  }
  reflectionGroup {
    id
    voteCount
  }
`

const vote = async (reflectionGroupId: string, isUnvote: boolean, bearerToken: string) => {
  const voteResponse = await sendPublic({
    query: `
      mutation VoteForReflectionGroupMutation($reflectionGroupId: ID!, $isUnvote: Boolean) {
        voteForReflectionGroup(reflectionGroupId: $reflectionGroupId, isUnvote: $isUnvote) {
          ${VOTE_PAYLOAD_FIELDS}
        }
      }
    `,
    variables: {reflectionGroupId, isUnvote},
    bearerToken
  })
  expect(voteResponse.errors).toBeUndefined()
  return voteResponse.data.voteForReflectionGroup
}

const subscribeToVotes = (meetingId: string, token: string) =>
  subscribeToNotifications(
    token,
    `
      subscription VoteSubscription {
        meetingSubscription(meetingId: "${meetingId}") {
          fieldName
          VoteForReflectionGroupPayload {
            ${VOTE_PAYLOAD_FIELDS}
          }
        }
      }
    `
  )

const getVotePayload = ({payload}: {payload?: any}) =>
  payload?.data?.meetingSubscription?.VoteForReflectionGroupPayload

const getRetroMembers = async (meetingId: string, bearerToken: string) => {
  const membersQuery = await sendPublic({
    query: `
      query RetroMembersQuery($meetingId: ID!) {
        viewer {
          meeting(meetingId: $meetingId) {
            endedAt
            ... on RetrospectiveMeeting {
              votesRemaining
              viewerMeetingMember {
                id
                updatedAt
                votesRemaining
              }
              meetingMembers {
                id
                updatedAt
                votesRemaining
              }
            }
          }
        }
      }
    `,
    variables: {meetingId},
    bearerToken
  })
  expect(membersQuery.errors).toBeUndefined()
  return membersQuery.data.viewer.meeting as {meetingMembers: {id: string}[]}
}

const endRetro = async (meetingId: string, cookie: string) => {
  const endResponse = await sendPublic({
    query: `
      mutation EndRetrospectiveMutation($meetingId: ID!) {
        endRetrospective(meetingId: $meetingId) {
          __typename
        }
      }
    `,
    variables: {meetingId},
    cookie
  })
  expect(endResponse.errors).toBeUndefined()
}

afterAll(async () => {
  await closePg()
})

test('By default all reflections are anonymous', async () => {
  const {userId, cookie} = await signUp()
  const teamId = (await getUserTeams(userId))[0].id

  const meetingSettings = await getMeetingSettings(teamId, cookie)
  expect(meetingSettings.disableAnonymity).toEqual(false)

  const meeting = await startRetro(teamId, cookie)
  const reflectPrompts = meeting.phases.find(({reflectPrompts}) => !!reflectPrompts)!.reflectPrompts
  const reflection = await addReflection(meeting.id, reflectPrompts[0].id, cookie)

  expect(reflection).toEqual({
    creatorId: null,
    creator: null
  })
})

test('Creator is visible when disableAnonymity is set', async () => {
  const {userId, cookie} = await signUp()
  const teamId = (await getUserTeams(userId))[0].id

  const meetingSettings = await getMeetingSettings(teamId, cookie)
  await setDisableAnonymity(meetingSettings.id, true, cookie)
  const updatedMeetingSettings = await getMeetingSettings(teamId, cookie)
  expect(updatedMeetingSettings.disableAnonymity).toEqual(true)

  const meeting = await startRetro(teamId, cookie)
  const reflectPrompts = meeting.phases.find(({reflectPrompts}) => !!reflectPrompts)!.reflectPrompts
  const reflection = await addReflection(meeting.id, reflectPrompts[0].id, cookie)

  expect(reflection).toEqual({
    creatorId: userId,
    creator: {
      id: userId
    }
  })
})

test('Super user can always read creatorId of a reflection', async () => {
  const {userId, email, cookie, password} = await signUp()
  const teamId = (await getUserTeams(userId))[0].id

  const meetingSettings = await getMeetingSettings(teamId, cookie)
  expect(meetingSettings.disableAnonymity).toEqual(false)

  const meeting = await startRetro(teamId, cookie)
  const reflectPrompts = meeting.phases.find(({reflectPrompts}) => !!reflectPrompts)!.reflectPrompts

  await addReflection(meeting.id, reflectPrompts[0].id, cookie)

  const pg = getPg()
  await pg.query(`UPDATE "User" SET rol='su' WHERE id='${userId}'`)

  const login = await sendPublic({
    query: `
      mutation LoginWithPasswordMutation(
        $email: ID!
        $password: String!
      ) {
        loginWithPassword(email: $email, password: $password) {
          __typename
        }
      }
    `,
    variables: {
      email,
      password
    }
  })

  const superUsermeetingQuery = await sendPublic({
    query: `
      query($meetingId: ID!) {
        viewer {
          meeting(meetingId: $meetingId) {
            ... on RetrospectiveMeeting {
              reflectionGroups {
                id
                reflections {
                  creatorId
                  creator {
                    id
                  }
                }
              }
            }
          }
        }
      }
    `,
    variables: {
      meetingId: meeting.id
    },
    cookie: login.cookie
  })

  const reflection = superUsermeetingQuery.data.viewer.meeting.reflectionGroups[0].reflections[0]
  expect(reflection).toEqual({
    creatorId: userId,
    creator: null // we still hide this to avoid accidentally show the author for super users
  })
})

test('A vote reaches everyone in the retro, but only the voter gets their meeting member', async () => {
  const {voter, teammate, meetingId, reflectionGroupId, totalVotes} =
    await startRetroWithTeammates()
  const [voterStream, teammateStream] = await Promise.all([
    subscribeToVotes(meetingId, voter.bearerToken),
    subscribeToVotes(meetingId, teammate.bearerToken)
  ])
  const streams = [voterStream, teammateStream]

  const voteResponses: unknown[] = []
  for (const voteCount of [1, 0]) {
    voteResponses.push(await vote(reflectionGroupId, voteCount === 0, voter.bearerToken))
    await Promise.all(
      streams.map(({waitFor}) =>
        waitFor((message) => getVotePayload(message)?.reflectionGroup?.voteCount === voteCount)
      )
    )
  }
  streams.forEach(({socket}) => socket.close())

  const voterPayloads = [1, 0].map((voteCount) => ({
    meeting: {votesRemaining: 3 * totalVotes - voteCount},
    meetingMember: {
      id: MeetingMemberId.join(meetingId, voter.userId),
      votesRemaining: totalVotes - voteCount
    },
    reflectionGroup: {id: reflectionGroupId, voteCount}
  }))
  const teammatePayloads = voterPayloads.map((payload) => ({...payload, meetingMember: null}))
  const messagesWithErrors = streams
    .flatMap(({messages}) => messages)
    .filter(({payload}) => payload?.errors)
  expect(messagesWithErrors).toEqual([])
  expect(voteResponses).toEqual(voterPayloads)
  expect(voterStream.messages.map(getVotePayload).filter(Boolean)).toEqual(voterPayloads)
  expect(teammateStream.messages.map(getVotePayload).filter(Boolean)).toEqual(teammatePayloads)
}, 20_000)

test('Members see only their own votes and last update, even after the retro ends', async () => {
  const {facilitator, voter, teammate, meetingId, reflectionGroupId, totalVotes} =
    await startRetroWithTeammates()
  await vote(reflectionGroupId, false, voter.bearerToken)
  const activeRetro = await getRetroMembers(meetingId, teammate.bearerToken)
  await endRetro(meetingId, facilitator.cookie)
  const endedRetro = await getRetroMembers(meetingId, teammate.bearerToken)

  const ownMember = {
    id: MeetingMemberId.join(meetingId, teammate.userId),
    updatedAt: expect.any(String),
    votesRemaining: totalVotes
  }
  const otherMembers = [facilitator, voter].map(({userId}) => ({
    id: MeetingMemberId.join(meetingId, userId),
    updatedAt: null,
    votesRemaining: null
  }))
  const expectedRetro = {
    votesRemaining: 3 * totalVotes - 1,
    viewerMeetingMember: ownMember,
    meetingMembers: expect.toIncludeSameMembers([ownMember, ...otherMembers])
  }
  expect(activeRetro).toEqual({...expectedRetro, endedAt: null})
  expect(endedRetro).toEqual({...expectedRetro, endedAt: expect.any(String)})
}, 60_000)

test('Meeting members stay sorted by id when one of them votes', async () => {
  const {facilitator, voter, teammate, meetingId, reflectionGroupId} =
    await startRetroWithTeammates()
  const {meetingMembers: membersBeforeVote} = await getRetroMembers(meetingId, teammate.bearerToken)
  await vote(reflectionGroupId, false, voter.bearerToken)
  const {meetingMembers: membersAfterVote} = await getRetroMembers(meetingId, teammate.bearerToken)

  const sortedMemberIds = [facilitator, voter, teammate]
    .map(({userId}) => MeetingMemberId.join(meetingId, userId))
    .sort()
  expect(membersBeforeVote.map(({id}) => id)).toEqual(sortedMemberIds)
  expect(membersAfterVote.map(({id}) => id)).toEqual(sortedMemberIds)
}, 20_000)
