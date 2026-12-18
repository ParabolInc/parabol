import {getNewDataLoader} from '../dataloader/getNewDataLoader'
import generateUID from '../generateUID'
import saveSlackLogin, {saveSlackProvider} from '../notifications/__tests__/saveSlackLogin'
import {makeBrowserKeys} from '../notifications/__tests__/webPushTestKeys'
import notificationEventWays, {
  isDeliverable,
  type NotificationEvent,
  type NotificationWay,
  notificationEvents
} from '../notifications/notificationEventWays'
import getKysely from '../postgres/getKysely'
import {CipherId} from '../utils/CipherId'
import {addOrg, addTeammate, createPatBearerToken, sendPublic, signUp} from './common'

const SETTINGS_FIELDS = `
  notificationSettings {
    events {
      event
      ways
      deliverableWays
    }
    teams {
      team {
        id
      }
      isMuted
      hasNoChannel
      channels {
        id
        service
        connectionId
        connectionName
        channelId
        channelName
      }
      events {
        event
        ways
      }
    }
    organizations {
      organization {
        id
      }
      channels {
        service
        connectionId
        channelId
      }
    }
    connections {
      service
      connectionId
      name
      accountName
      accountId
      directChannelId
      accessToken
    }
  }
`

const VIEWER_SETTINGS = `
  query ViewerNotificationSettings {
    viewer {
      ${SETTINGS_FIELDS}
    }
  }
`

const TEAMMATE_SETTINGS = `
  query TeammateNotificationSettings($teamId: ID!) {
    viewer {
      team(teamId: $teamId) {
        teamMembers {
          user {
            id
            notificationSettings {
              connections {
                accessToken
              }
            }
          }
        }
      }
    }
  }
`

const SET_WAY = `
  mutation SetNotificationWay(
    $way: NotificationWayEnum!
    $events: [NotificationEventEnum!]
    $event: NotificationEventEnum
    $isOn: Boolean
    $teamId: ID
  ) {
    setNotificationWay(way: $way, events: $events, event: $event, isOn: $isOn, teamId: $teamId) {
      user {
        ${SETTINGS_FIELDS}
      }
    }
  }
`

const SET_CHANNEL = `
  mutation SetNotificationChannel(
    $teamId: ID
    $orgId: ID
    $channel: NotificationChannelInput
    $hasNoChannel: Boolean
  ) {
    setNotificationChannel(
      teamId: $teamId
      orgId: $orgId
      channel: $channel
      hasNoChannel: $hasNoChannel
    ) {
      user {
        ${SETTINGS_FIELDS}
      }
    }
  }
`

const UPDATE_INTEGRATION = `
  mutation UpdateIntegration($integrationId: ID!) {
    updateIntegration(integrationId: $integrationId, isDefault: true) {
      user {
        id
      }
    }
  }
`

const TEAM_SERVICES = `
  query TeamServices($teamId: ID!) {
    viewer {
      teamMember(teamId: $teamId) {
        services {
          service
          isConnected
          cloudProvider {
            id
          }
          sharedProviders {
            id
          }
          auth {
            ... on TeamMemberIntegrationAuthOAuth2 {
              accessToken
            }
          }
          ... on NotifierIntegrationService {
            notificationEvents
            notificationChannel {
              connectionId
              channelId
            }
          }
        }
      }
    }
  }
`

const REMOVE_INTEGRATION = `
  mutation RemoveIntegration($integrationId: ID!) {
    removeIntegration(integrationId: $integrationId) {
      user {
        ${SETTINGS_FIELDS}
      }
    }
  }
`

const UPDATE_TEAM = `
  mutation UpdateTeamNotificationPreference(
    $teamId: ID!
    $isMuted: Boolean
    $followsAllTeams: Boolean
  ) {
    updateTeamNotificationPreference(
      teamId: $teamId
      isMuted: $isMuted
      followsAllTeams: $followsAllTeams
    ) {
      user {
        ${SETTINGS_FIELDS}
      }
    }
  }
`

const CREATE_TASK = `
  mutation CreateTask($newTask: CreateTaskInput!) {
    createTask(newTask: $newTask) {
      task {
        id
      }
    }
  }
`

interface EventSetting {
  event: string
  ways: string[]
  deliverableWays?: string[]
}

interface ChannelSetting {
  id?: string
  service: string
  connectionId: string
  connectionName?: string
  channelId: string | null
  channelName?: string | null
}

interface NotificationSettings {
  events: EventSetting[]
  teams: {
    team: {id: string}
    isMuted: boolean
    hasNoChannel: boolean
    channels: ChannelSetting[]
    events: EventSetting[] | null
  }[]
  organizations: {organization: {id: string}; channels: ChannelSetting[]}[]
  connections: {
    service: string
    connectionId: string
    name: string
    accountName: string | null
    accountId: string | null
    directChannelId: string | null
    accessToken: string | null
  }[]
}

type Credentials = {cookie: string} | {bearerToken: string}

const pg = getKysely()

afterAll(async () => {
  await pg.destroy()
})

/** Connects a Slack workspace through a provider of the organization's own, and gives the connection's id */
const connectSlack = async (userId: string, orgId: string) => {
  const slackTeamId = `T${generateUID()}`
  const slackLoginId = await saveSlackLogin(userId, await saveSlackProvider(orgId), slackTeamId)
  return {slackTeamId, connectionId: CipherId.toClient(slackLoginId, 'integration')}
}

/** Turns a webhook on for a user, and gives the connection's id */
const turnOnWebhook = async (userId: string, providerId: number) => {
  const login = await pg
    .insertInto('Integration')
    .values({userId, providerId, service: 'mattermost'})
    .returning('id')
    .executeTakeFirstOrThrow()
  return CipherId.toClient(login.id, 'integration')
}

const saveWebhookProvider = async (owner: {teamId: string} | {orgId: string}) => {
  const provider = await pg
    .insertInto('IntegrationProvider')
    .values({
      ...owner,
      service: 'mattermost',
      authStrategy: 'webhook',
      scope: 'teamId' in owner ? 'team' : 'org',
      webhookUrl: 'https://chat.example.com/hooks/abc'
    })
    .returning('id')
    .executeTakeFirstOrThrow()
  return provider.id
}

const readSettings = async (credentials: Credentials) => {
  const res = await sendPublic({query: VIEWER_SETTINGS, ...credentials})
  expect(res.errors).toBeUndefined()
  return res.data.viewer.notificationSettings as NotificationSettings
}

const setWay = (
  credentials: Credentials,
  variables: {way: string; events?: string[]; event?: string; isOn?: boolean; teamId?: string}
) => sendPublic({query: SET_WAY, variables, ...credentials})

const setChannel = (
  credentials: Credentials,
  variables: {
    teamId?: string
    orgId?: string
    channel?: {connectionId: string; channelId?: string; channelName?: string}
    hasNoChannel?: boolean
  }
) => sendPublic({query: SET_CHANNEL, variables, ...credentials})

const eventsWith = (settings: EventSetting[], way: string) =>
  settings.filter(({ways}) => ways.includes(way)).map(({event}) => event)

const defaultEventsWith = (way: string) =>
  notificationEvents.filter((event) =>
    (notificationEventWays[event].defaultWays as readonly string[]).includes(way)
  )

// the server under test reads the same env as this process, so both agree on whether it can send push
const offeredWays = (event: NotificationEvent, ways: readonly NotificationWay[]) =>
  ways.filter((way) => isDeliverable(event, way))

const PUSH_SUBSCRIPTIONS = `
  query PushSubscriptions {
    viewer {
      notificationSettings {
        pushSubscriptionEndpoints
      }
    }
  }
`

const ADD_PUSH_SUBSCRIPTION = `
  mutation AddPushSubscription($endpoint: String!, $p256dh: String!, $auth: String!) {
    addPushSubscription(endpoint: $endpoint, p256dh: $p256dh, auth: $auth) {
      user {
        notificationSettings {
          pushSubscriptionEndpoints
        }
      }
    }
  }
`

const REMOVE_PUSH_SUBSCRIPTION = `
  mutation RemovePushSubscription($endpoint: String!) {
    removePushSubscription(endpoint: $endpoint) {
      user {
        notificationSettings {
          pushSubscriptionEndpoints
        }
      }
    }
  }
`

const expectRefusal = (res: {errors?: unknown; data?: unknown}, code: string) => {
  expect(res.errors).toEqual([
    expect.objectContaining({extensions: expect.objectContaining({code})})
  ])
}

test('the viewer reads their choices, teams, organizations and chat connections', async () => {
  const {userId, teamId, orgId, cookie} = await signUp()
  const {slackTeamId, connectionId} = await connectSlack(userId, orgId)

  const settings = await readSettings({cookie})

  expect(settings.events).toEqual(
    notificationEvents.map((event) => ({
      event,
      ways: expect.arrayContaining(offeredWays(event, notificationEventWays[event].defaultWays)),
      deliverableWays: offeredWays(event, notificationEventWays[event].deliverableWays)
    }))
  )
  expect(settings.events.map(({ways}) => ways.length)).toEqual(
    notificationEvents.map(
      (event) => offeredWays(event, notificationEventWays[event].defaultWays).length
    )
  )
  expect(settings.teams).toEqual([
    {team: {id: teamId}, isMuted: false, hasNoChannel: false, channels: [], events: null}
  ])
  expect(settings.organizations).toEqual([{organization: {id: orgId}, channels: []}])
  expect(settings.connections).toEqual([
    {
      service: 'slack',
      connectionId,
      name: 'Workspace',
      accountName: 'tester',
      accountId: slackTeamId,
      directChannelId: `U-${userId}`,
      accessToken: `xoxb-${slackTeamId}`
    }
  ])
})

test('a teammate cannot read the viewer’s settings or their Slack token', async () => {
  const {userId, teamId, orgId} = await signUp()
  const {slackTeamId} = await connectSlack(userId, orgId)
  const teammate = await addTeammate(teamId)

  const res = await sendPublic({
    query: TEAMMATE_SETTINGS,
    variables: {teamId},
    bearerToken: teammate.bearerToken
  })

  expect(res.errors).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        extensions: expect.objectContaining({code: 'FORBIDDEN'}),
        path: expect.arrayContaining(['notificationSettings'])
      })
    ])
  )
  expect(JSON.stringify(res.data)).not.toContain(slackTeamId)
})

test('one way goes off for one event, then for every event, then comes back', async () => {
  const {cookie} = await signUp()
  const slackEvents = defaultEventsWith('slack')
  const allButMeetingStart = slackEvents.filter((event) => event !== 'meetingStart')

  const oneOff = await setWay({cookie}, {way: 'slack', events: allButMeetingStart})
  expect(oneOff.errors).toBeUndefined()
  expect(
    eventsWith(oneOff.data.setNotificationWay.user.notificationSettings.events, 'slack')
  ).toEqual(allButMeetingStart)

  const columnOff = await setWay({cookie}, {way: 'slack', events: []})
  expect(
    eventsWith(columnOff.data.setNotificationWay.user.notificationSettings.events, 'slack')
  ).toEqual([])

  await setWay({cookie}, {way: 'slack', events: slackEvents})
  const {events} = await readSettings({cookie})
  expect(eventsWith(events, 'slack')).toEqual(slackEvents)
  expect(eventsWith(events, 'email')).toEqual(defaultEventsWith('email'))
})

test('a team’s own choice leaves the choices for all teams alone', async () => {
  const {teamId, cookie} = await signUp()

  const res = await setWay({cookie}, {way: 'email', events: ['PAGE_SHARED'], teamId})

  expect(res.errors).toBeUndefined()
  const settings = res.data.setNotificationWay.user.notificationSettings as NotificationSettings
  expect(eventsWith(settings.events, 'email')).toEqual(defaultEventsWith('email'))
  const [teamPreference] = settings.teams
  expect(teamPreference!.events).toHaveLength(notificationEvents.length)
  expect(eventsWith(teamPreference!.events!, 'email')).toEqual(['PAGE_SHARED'])
  expect(eventsWith(teamPreference!.events!, 'slack')).toEqual(defaultEventsWith('slack'))
})

test('one event goes off for a team, which follows all teams for the rest and for all of it once it is back on', async () => {
  const {teamId, cookie} = await signUp()
  const turnedOff = await setWay(
    {cookie},
    {way: 'slack', event: 'MEETING_STAGE_TIME_LIMIT_START', isOn: false, teamId}
  )

  expect(turnedOff.errors).toBeUndefined()
  const [teamPreference] = turnedOff.data.setNotificationWay.user.notificationSettings
    .teams as NotificationSettings['teams']
  expect(eventsWith(teamPreference!.events!, 'slack')).toEqual(
    defaultEventsWith('slack').filter((event) => event !== 'MEETING_STAGE_TIME_LIMIT_START')
  )
  await setWay({cookie}, {way: 'slack', events: ['meetingEnd']})
  const followingAllTeams = await readSettings({cookie})
  expect(eventsWith(followingAllTeams.teams[0]!.events!, 'slack')).toEqual(['meetingEnd'])

  await setWay({cookie}, {way: 'slack', events: defaultEventsWith('slack')})
  const turnedOn = await setWay(
    {cookie},
    {way: 'slack', event: 'MEETING_STAGE_TIME_LIMIT_START', isOn: true, teamId}
  )
  expect(turnedOn.data.setNotificationWay.user.notificationSettings.teams[0].events).toBeNull()
  expectRefusal(
    await setWay({cookie}, {way: 'slack', events: [], event: 'meetingEnd', isOn: true}),
    'BAD_USER_INPUT'
  )
  expectRefusal(await setWay({cookie}, {way: 'slack', event: 'meetingEnd'}), 'BAD_USER_INPUT')
})

test('a team member sees where their chat tool posts for the team, and never its token', async () => {
  const {userId, teamId, orgId, cookie} = await signUp()
  const {slackTeamId, connectionId} = await connectSlack(userId, orgId)
  const readSlackService = async () => {
    const res = await sendPublic({query: TEAM_SERVICES, variables: {teamId}, cookie})
    expect(res.errors).toBeUndefined()
    expect(JSON.stringify(res.data)).not.toContain(`xoxb-${slackTeamId}`)
    const services = res.data.viewer.teamMember.services as {service: string}[]
    return services.find(({service}) => service === 'slack')
  }

  expect(await readSlackService()).toMatchObject({isConnected: false, notificationChannel: null})

  await setChannel({cookie}, {teamId, channel: {connectionId, channelId: 'C0TEAM'}})
  expect(await readSlackService()).toMatchObject({
    isConnected: true,
    auth: null,
    notificationEvents: defaultEventsWith('slack'),
    notificationChannel: {connectionId, channelId: 'C0TEAM'}
  })
})

test('a chat tool’s login cannot be made the default or moved, since its channels say where it is used', async () => {
  const {userId, orgId, cookie} = await signUp()
  const {connectionId} = await connectSlack(userId, orgId)

  expectRefusal(
    await sendPublic({query: UPDATE_INTEGRATION, variables: {integrationId: connectionId}, cookie}),
    'CONFLICT'
  )
})

test('a way the server cannot deliver for an event is refused, and nothing changes', async () => {
  const {cookie} = await signUp()

  const res = await setWay({cookie}, {way: 'email', events: ['meetingStart']})

  expectRefusal(res, 'BAD_USER_INPUT')
  const {events} = await readSettings({cookie})
  expect(eventsWith(events, 'email')).toEqual(defaultEventsWith('email'))
})

test('choices for a team the viewer is not on are refused', async () => {
  const {cookie} = await signUp()
  const stranger = await signUp()

  expectRefusal(
    await setWay({cookie}, {way: 'slack', events: [], teamId: stranger.teamId}),
    'FORBIDDEN'
  )
  expectRefusal(
    await sendPublic({
      query: UPDATE_TEAM,
      variables: {teamId: stranger.teamId, isMuted: true},
      cookie
    }),
    'FORBIDDEN'
  )
  const strangerSettings = await readSettings({cookie: stranger.cookie})
  expect(strangerSettings.teams[0]).toMatchObject({isMuted: false, events: null})
})

test('a team posts to the channel the viewer chooses, then nowhere, then its organization’s default', async () => {
  const {userId, teamId, orgId, cookie} = await signUp()
  const {connectionId} = await connectSlack(userId, orgId)
  const teamChannel = {connectionId, channelId: 'C0TEAM'}

  const chosen = await setChannel(
    {cookie},
    {teamId, channel: {...teamChannel, channelName: 'team'}}
  )
  expect(chosen.errors).toBeUndefined()
  expect(chosen.data.setNotificationChannel.user.notificationSettings.teams[0]).toMatchObject({
    hasNoChannel: false,
    channels: [
      {
        id: expect.stringMatching(/^notificationChannel:\d+$/),
        service: 'slack',
        ...teamChannel,
        connectionName: 'Workspace',
        channelName: 'team'
      }
    ]
  })

  const nowhere = await setChannel({cookie}, {teamId, hasNoChannel: true})
  expect(nowhere.data.setNotificationChannel.user.notificationSettings.teams[0]).toMatchObject({
    hasNoChannel: true,
    channels: []
  })

  const defaultChannel = {connectionId, channelId: 'C0DEFAULT'}
  await setChannel({cookie}, {orgId, channel: defaultChannel})
  const dataLoader = getNewDataLoader('notificationSettings.test')
  expect(await dataLoader.get('notificationChannelsByTeamId').load(teamId)).toEqual([])
  dataLoader.dispose()

  const followingDefault = await setChannel({cookie}, {teamId})
  const settings = followingDefault.data.setNotificationChannel.user
    .notificationSettings as NotificationSettings
  expect(settings.teams[0]).toMatchObject({hasNoChannel: false, channels: []})
  expect(settings.organizations).toEqual([
    {organization: {id: orgId}, channels: [{service: 'slack', ...defaultChannel}]}
  ])
  const freshDataLoader = getNewDataLoader('notificationSettings.test')
  expect(await freshDataLoader.get('notificationChannelsByTeamId').load(teamId)).toMatchObject([
    {userId, service: 'slack', channelId: 'C0DEFAULT', isDefault: true}
  ])
  freshDataLoader.dispose()
})

test('a webhook the viewer turned on for the team can be its channel, and one set up for another team cannot', async () => {
  const {userId, teamId, cookie} = await signUp()
  const stranger = await signUp()
  const teamWebhookConnectionId = await turnOnWebhook(userId, await saveWebhookProvider({teamId}))
  const strangerProviderId = await saveWebhookProvider({teamId: stranger.teamId})
  const strangerTeamWebhookConnectionId = await turnOnWebhook(userId, strangerProviderId)
  const strangerConnectionId = await turnOnWebhook(stranger.userId, strangerProviderId)

  const chosen = await setChannel(
    {cookie},
    {teamId, channel: {connectionId: teamWebhookConnectionId}}
  )
  expect(chosen.errors).toBeUndefined()
  expect(chosen.data.setNotificationChannel.user.notificationSettings.teams[0].channels).toEqual([
    expect.objectContaining({
      service: 'mattermost',
      connectionId: teamWebhookConnectionId,
      connectionName: 'chat.example.com',
      channelId: null
    })
  ])

  expectRefusal(
    await setChannel({cookie}, {teamId, channel: {connectionId: strangerTeamWebhookConnectionId}}),
    'FORBIDDEN'
  )
  expectRefusal(
    await setChannel({cookie}, {teamId, channel: {connectionId: strangerConnectionId}}),
    'FORBIDDEN'
  )
})

test('disconnecting a Slack workspace forgets every channel chosen in it and leaves the viewer’s other workspace alone', async () => {
  const {userId, teamId, orgId, cookie} = await signUp()
  const {connectionId} = await connectSlack(userId, orgId)
  const keptOrg = await addOrg(cookie)
  const kept = await connectSlack(userId, keptOrg.orgId)
  const chosenChannels = [
    {teamId, channel: {connectionId, channelId: 'C0TEAM'}},
    {orgId, channel: {connectionId, channelId: 'C0DEFAULT'}},
    {teamId: keptOrg.teamId, channel: {connectionId: kept.connectionId, channelId: 'C0KEPT'}}
  ]
  for (const chosenChannel of chosenChannels) {
    expect((await setChannel({cookie}, chosenChannel)).errors).toBeUndefined()
  }

  const res = await sendPublic({
    query: REMOVE_INTEGRATION,
    variables: {integrationId: connectionId},
    cookie
  })

  expect(res.errors).toBeUndefined()
  const settings = res.data.removeIntegration.user.notificationSettings as NotificationSettings
  expect(settings.connections).toMatchObject([{connectionId: kept.connectionId}])
  expect(settings.teams.flatMap(({channels}) => channels)).toMatchObject([
    {connectionId: kept.connectionId, channelId: 'C0KEPT'}
  ])
  expect(settings.organizations).toContainEqual({organization: {id: orgId}, channels: []})
  const slackLogins = await pg
    .selectFrom('Integration')
    .select(['providerUserId', 'isActive', 'accessToken'])
    .where('userId', '=', userId)
    .where('service', '=', 'slack')
    .orderBy('id')
    .execute()
  expect(slackLogins).toMatchObject([
    {isActive: false, accessToken: null},
    {providerUserId: kept.slackTeamId, isActive: true, accessToken: `xoxb-${kept.slackTeamId}`}
  ])
})

test('disconnecting a Slack workspace someone else connected is refused', async () => {
  const {cookie} = await signUp()
  const stranger = await signUp()
  const strangerSlack = await connectSlack(stranger.userId, stranger.orgId)

  expectRefusal(
    await sendPublic({
      query: REMOVE_INTEGRATION,
      variables: {integrationId: strangerSlack.connectionId},
      cookie
    }),
    'FORBIDDEN'
  )
  const strangerSettings = await readSettings({cookie: stranger.cookie})
  expect(strangerSettings.connections).toMatchObject([{connectionId: strangerSlack.connectionId}])
})

test('someone else’s Slack workspace, another organization and a missing place are refused', async () => {
  const {teamId, orgId, cookie} = await signUp()
  const stranger = await signUp()
  const strangerSlack = await connectSlack(stranger.userId, stranger.orgId)
  const strangerChannel = {connectionId: strangerSlack.connectionId, channelId: 'C0X'}

  expectRefusal(await setChannel({cookie}, {teamId, channel: strangerChannel}), 'FORBIDDEN')
  expectRefusal(await setChannel({cookie}, {orgId: stranger.orgId}), 'FORBIDDEN')
  expectRefusal(await setChannel({cookie}, {teamId: stranger.teamId}), 'FORBIDDEN')
  expectRefusal(await setChannel({cookie}, {teamId, orgId}), 'FORBIDDEN')
  expectRefusal(await setChannel({cookie}, {orgId, hasNoChannel: true}), 'BAD_USER_INPUT')
  expectRefusal(await setChannel({cookie}, {teamId, channel: {connectionId: 'x'}}), 'FORBIDDEN')

  const settings = await readSettings({cookie})
  expect(settings.teams[0]).toMatchObject({hasNoChannel: false, channels: []})
  expect(settings.organizations[0]!.channels).toEqual([])
})

test('a team is muted, given choices of its own, and set to follow all teams again', async () => {
  const {teamId, cookie} = await signUp()
  const updateTeam = async (variables: {isMuted?: boolean; followsAllTeams?: boolean}) => {
    const res = await sendPublic({query: UPDATE_TEAM, variables: {teamId, ...variables}, cookie})
    expect(res.errors).toBeUndefined()
    const settings = res.data.updateTeamNotificationPreference.user
      .notificationSettings as NotificationSettings
    return settings.teams[0]!
  }

  expect(await updateTeam({isMuted: true})).toMatchObject({isMuted: true, events: null})

  const ownChoices = await updateTeam({isMuted: false, followsAllTeams: false})
  expect(ownChoices.isMuted).toBe(false)
  expect(eventsWith(ownChoices.events!, 'slack')).toEqual(defaultEventsWith('slack'))

  await setWay({cookie}, {way: 'slack', events: []})
  const settings = await readSettings({cookie})
  expect(eventsWith(settings.teams[0]!.events!, 'slack')).toEqual(defaultEventsWith('slack'))

  expect(await updateTeam({followsAllTeams: true})).toMatchObject({events: null})
})

test('someone who turned the app off for assigned tasks gets no notification, and a teammate still does', async () => {
  const {teamId, cookie} = await signUp()
  const quietTeammate = await addTeammate(teamId)
  const teammate = await addTeammate(teamId)
  const appEventsButTasks = defaultEventsWith('app').filter((event) => event !== 'TASK_ASSIGNED')
  const turnedOff = await setWay(
    {bearerToken: quietTeammate.bearerToken},
    {way: 'app', events: appEventsButTasks}
  )
  expect(turnedOff.errors).toBeUndefined()

  for (const assignee of [quietTeammate, teammate]) {
    const created = await sendPublic({
      query: CREATE_TASK,
      variables: {newTask: {status: 'active', teamId, userId: assignee.userId}},
      cookie
    })
    expect(created.errors).toBeUndefined()
  }

  const taskNotifications = await pg
    .selectFrom('Notification')
    .select(['userId', 'involvement'])
    .where('type', '=', 'TASK_INVOLVES')
    .where('userId', 'in', [quietTeammate.userId, teammate.userId])
    .execute()
  expect(taskNotifications).toEqual([{userId: teammate.userId, involvement: 'ASSIGNEE'}])
})

test('a browser is saved for push only on a server that can send it, and only for its own user', async () => {
  const {cookie} = await signUp()
  const {cookie: otherCookie} = await signUp()
  const {decrypt: _decrypt, ...browserKeys} = makeBrowserKeys()
  const endpoint = `https://fcm.googleapis.com/fcm/send/${generateUID()}`

  const added = await sendPublic({
    query: ADD_PUSH_SUBSCRIPTION,
    variables: {endpoint, ...browserKeys},
    cookie
  })

  if (!isDeliverable('MENTIONED', 'push')) {
    expectRefusal(added, 'NOT_IMPLEMENTED')
    const settings = await sendPublic({query: PUSH_SUBSCRIPTIONS, cookie})
    expect(settings.data.viewer.notificationSettings.pushSubscriptionEndpoints).toEqual([])
    return
  }
  expect(
    added.data.addPushSubscription.user.notificationSettings.pushSubscriptionEndpoints
  ).toEqual([endpoint])
  const otherSettings = await sendPublic({query: PUSH_SUBSCRIPTIONS, cookie: otherCookie})
  expect(otherSettings.data.viewer.notificationSettings.pushSubscriptionEndpoints).toEqual([])
  await sendPublic({query: REMOVE_PUSH_SUBSCRIPTION, variables: {endpoint}, cookie: otherCookie})
  const removed = await sendPublic({
    query: REMOVE_PUSH_SUBSCRIPTION,
    variables: {endpoint: 'https://fcm.googleapis.com/fcm/send/not-mine'},
    cookie
  })
  expect(
    removed.data.removePushSubscription.user.notificationSettings.pushSubscriptionEndpoints
  ).toEqual([endpoint])
})

test('a push address that is not a push service is refused', async () => {
  const {cookie} = await signUp()
  const {decrypt: _decrypt, ...browserKeys} = makeBrowserKeys()

  const added = await sendPublic({
    query: ADD_PUSH_SUBSCRIPTION,
    variables: {endpoint: 'https://attacker.example/collect', ...browserKeys},
    cookie
  })

  expectRefusal(added, isDeliverable('MENTIONED', 'push') ? 'BAD_USER_INPUT' : 'NOT_IMPLEMENTED')
})

test('a personal access token with every scope cannot read the settings, their Slack token, or change them', async () => {
  const {userId, orgId, cookie} = await signUp()
  const {slackTeamId} = await connectSlack(userId, orgId)
  const bearerToken = await createPatBearerToken(
    cookie,
    ['USERS_READ', 'USERS_WRITE', 'TEAMS_READ', 'TEAMS_WRITE', 'ORGS_READ', 'ORGS_WRITE'],
    {grantedOrgIds: null, grantedTeamIds: null, grantedPageIds: null}
  )

  const settings = await sendPublic({query: VIEWER_SETTINGS, bearerToken})
  expect(settings.errors?.[0]?.message).toBe('This kind of access token cannot do this')
  expect(JSON.stringify(settings)).not.toContain(`xoxb-${slackTeamId}`)

  const changed = await sendPublic({
    query: SET_WAY,
    variables: {way: 'slack', events: []},
    bearerToken
  })
  expect(changed.errors?.[0]?.message).toBe('This kind of access token cannot do this')
  const settingsAfter = await readSettings({cookie})
  expect(eventsWith(settingsAfter.events, 'slack').length).toBeGreaterThan(0)
})
