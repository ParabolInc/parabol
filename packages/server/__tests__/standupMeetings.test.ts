import {randomUUIDv7} from 'crypto'
import dayjs from 'dayjs'
import MeetingSeriesId from 'parabol-client/shared/gqlIds/MeetingSeriesId'
import TeamMemberId from 'parabol-client/shared/gqlIds/TeamMemberId'
import {toDateTime} from 'parabol-client/shared/rruleUtil'
import getKysely from '../postgres/getKysely'
import {addTeammate, sendPublic, signUp, subscribeToNotifications} from './common'
import {waitForNotificationPayload} from './notificationFixtures'

const ENTERPRISE_TEMPLATE_ID = 'enterpriseDailyStandupTemplate'
const RRULE = `DTSTART;TZID=America/Toronto:20260520T070000
RRULE:FREQ=WEEKLY;INTERVAL=1;BYDAY=MO,TU,WE,TH,FR`
const WEEKDAY_CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']
const immediateRrule = () => {
  const start = dayjs().utc().add(5, 'second')
  return `DTSTART;TZID=UTC:${toDateTime(start, 'UTC')}
RRULE:FREQ=WEEKLY;INTERVAL=1;BYDAY=${WEEKDAY_CODES[start.day()]}`
}

const paragraph = (text: string) =>
  JSON.stringify({type: 'doc', content: [{type: 'paragraph', content: [{type: 'text', text}]}]})
const paragraphWithMention = (text: string, userId: string, label: string) =>
  JSON.stringify({
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        content: [
          {type: 'text', text},
          {type: 'mention', attrs: {id: userId, label}}
        ]
      }
    ]
  })
const paragraphWithMentions = (text: string, mentions: {userId: string; label: string}[]) =>
  JSON.stringify({
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        content: [
          {type: 'text', text},
          ...mentions.map(({userId, label}) => ({type: 'mention', attrs: {id: userId, label}}))
        ]
      }
    ]
  })
const EMPTY_DOC = JSON.stringify({type: 'doc', content: []})

const START_TEAM_PROMPT = `
  mutation StartTeamPrompt($teamId: ID!, $rrule: RRule) {
    startTeamPrompt(teamId: $teamId, rrule: $rrule) {
      meeting {
        id
        meetingPrompt
        template {
          id
        }
        prompts {
          id
          question
        }
      }
      meetingSeries {
        id
      }
    }
  }
`

const JOIN_MEETING = `
  mutation JoinMeeting($meetingId: ID!) {
    joinMeeting(meetingId: $meetingId) {
      meetingId
    }
  }
`

const UPSERT = `
  mutation Upsert($meetingId: ID!, $promptId: ID!, $content: String!) {
    upsertTeamPromptResponse(meetingId: $meetingId, promptId: $promptId, content: $content) {
      teamPromptResponse {
        id
        promptId
        sharedAt
        content
        plaintextContent
      }
    }
  }
`

const SHARE = `
  mutation Share($meetingId: ID!) {
    shareTeamPromptResponses(meetingId: $meetingId) {
      responses {
        id
        promptId
        sharedAt
        plaintextContent
      }
    }
  }
`

const ADD_REACTJI = `
  mutation AddReactji($meetingId: ID!, $reactableId: ID!) {
    addReactjiToReactable(
      meetingId: $meetingId
      reactableId: $reactableId
      reactableType: RESPONSE
      reactji: "heart"
    ) {
      __typename
    }
  }
`

const MEETING_RESPONSES = `
  query MeetingResponses($meetingId: ID!) {
    viewer {
      meeting(meetingId: $meetingId) {
        ... on TeamPromptMeeting {
          id
          responseCount
          responses {
            userId
            promptId
            sharedAt
            content
            plaintextContent
          }
          phases {
            ... on TeamPromptResponsesPhase {
              stages {
                teamMemberId
                responses {
                  promptId
                  sharedAt
                  content
                  plaintextContent
                }
              }
            }
          }
        }
      }
    }
  }
`

const END_TEAM_PROMPT = `
  mutation EndTeamPrompt($meetingId: ID!) {
    endTeamPrompt(meetingId: $meetingId) {
      meeting {
        id
      }
    }
  }
`

const START_SERIES_NOW = `
  mutation StartMeetingSeriesNow($meetingSeriesId: ID!) {
    startMeetingSeriesNow(meetingSeriesId: $meetingSeriesId) {
      meeting {
        id
        ... on TeamPromptMeeting {
          template {
            id
          }
          prompts {
            id
          }
        }
      }
    }
  }
`

const ADD_TEAM_PROMPT_TEMPLATE = `
  mutation AddPromptTemplate($teamId: ID!, $parentTemplateId: ID) {
    addPromptTemplate(teamId: $teamId, parentTemplateId: $parentTemplateId, type: teamPrompt) {
      template {
        id
        prompts {
          id
        }
      }
    }
  }
`

const UPDATE_TEMPLATE_SCOPE = `
  mutation UpdateTemplateScope($templateId: ID!, $scope: SharingScopeEnum!) {
    updateTemplateScope(templateId: $templateId, scope: $scope) {
      template {
        id
        scope
      }
      clonedTemplate {
        id
      }
    }
  }
`

const SELECT_TEMPLATE = `
  mutation SelectTemplate($selectedTemplateId: ID!, $teamId: ID!) {
    selectTemplate(selectedTemplateId: $selectedTemplateId, teamId: $teamId) {
      __typename
    }
  }
`

const startStandup = async (
  auth: {cookie?: string; bearerToken?: string},
  teamId: string,
  rrule?: string
) => {
  const res = await sendPublic({
    query: START_TEAM_PROMPT,
    variables: {teamId, rrule},
    ...auth
  })
  expect(res.errors).toBeUndefined()
  return res.data.startTeamPrompt
}

const selectTemplate = async (
  auth: {cookie: string},
  teamId: string,
  selectedTemplateId: string
) => {
  const res = await sendPublic({
    query: SELECT_TEMPLATE,
    variables: {teamId, selectedTemplateId},
    ...auth
  })
  expect(res.errors).toBeUndefined()
  return res.data.selectTemplate
}

const joinMeeting = async (auth: {cookie?: string; bearerToken?: string}, meetingId: string) => {
  const res = await sendPublic({query: JOIN_MEETING, variables: {meetingId}, ...auth})
  expect(res.errors).toBeUndefined()
}

const waitForSummaryText = async (meetingId: string, lastExpectedText: string) => {
  const deadline = Date.now() + 20000
  while (true) {
    const summaryPage = await getKysely()
      .selectFrom('Page')
      .select('plaintextContent')
      .where('summaryMeetingId', '=', meetingId)
      .executeTakeFirstOrThrow()
    const summaryText = summaryPage.plaintextContent ?? ''
    if (summaryText.includes(lastExpectedText) || Date.now() > deadline) return summaryText
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
}

const startTemplatedStandup = async () => {
  const owner = await signUp()
  const {meeting} = await startStandup({cookie: owner.cookie}, owner.teamId)
  await joinMeeting({cookie: owner.cookie}, meeting.id)
  return {owner, meeting}
}

test('startTeamPrompt uses the team default template and freezes its prompts', async () => {
  const {meeting} = await startTemplatedStandup()
  expect(meeting.template.id).toBe(ENTERPRISE_TEMPLATE_ID)
  expect(meeting.prompts.map((prompt: any) => prompt.question)).toEqual([
    'What are you working on? What has been completed recently?',
    "What are you stuck on, what's holding you back?",
    'What are you planning to work on next?'
  ])
  expect(meeting.meetingPrompt).toBe('What are you working on? What has been completed recently?')
})

test('startTeamPrompt uses the template selected for the team', async () => {
  const {teamId, cookie} = await signUp()
  const created = await sendPublic({
    query: ADD_TEAM_PROMPT_TEMPLATE,
    variables: {teamId, parentTemplateId: ENTERPRISE_TEMPLATE_ID},
    cookie
  })
  const {id: customTemplateId} = created.data.addPromptTemplate.template
  await selectTemplate({cookie}, teamId, customTemplateId)
  const {meeting} = await startStandup({cookie}, teamId)
  expect(meeting.template.id).toBe(customTemplateId)
  expect(meeting.prompts).toHaveLength(3)
})

test('a template scoped to another org cannot be selected or started', async () => {
  const [owner, attacker] = await Promise.all([signUp(), signUp()])
  const created = await sendPublic({
    query: ADD_TEAM_PROMPT_TEMPLATE,
    variables: {teamId: owner.teamId},
    cookie: owner.cookie
  })
  const {id: templateId} = created.data.addPromptTemplate.template
  const selected = await sendPublic({
    query: SELECT_TEMPLATE,
    variables: {teamId: attacker.teamId, selectedTemplateId: templateId},
    cookie: attacker.cookie
  })
  expect(selected.errors?.[0]).toMatchObject({
    message: 'Template is scoped to organization',
    extensions: {code: 'FORBIDDEN'}
  })
  const {meeting} = await startStandup({cookie: attacker.cookie}, attacker.teamId)
  expect(meeting.template.id).toBe(ENTERPRISE_TEMPLATE_ID)
})

test('startTeamPrompt records the template on a recurring series', async () => {
  const {teamId, cookie} = await signUp()
  const {meeting, meetingSeries} = await startStandup({cookie}, teamId, immediateRrule())
  expect(meeting.template.id).toBe(ENTERPRISE_TEMPLATE_ID)
  const series = await getKysely()
    .selectFrom('MeetingSeries')
    .select('templateId')
    .where('id', '=', MeetingSeriesId.split(meetingSeries.id))
    .executeTakeFirstOrThrow()
  expect(series.templateId).toBe(ENTERPRISE_TEMPLATE_ID)
})

test('a recurring standup started on its first occurrence runs until the next one', async () => {
  const {teamId, cookie} = await signUp()
  const {meeting} = await startStandup({cookie}, teamId, immediateRrule())
  const {scheduledEndTime} = await getKysely()
    .selectFrom('NewMeeting')
    .select('scheduledEndTime')
    .where('id', '=', meeting.id)
    .executeTakeFirstOrThrow()
  // the rule recurs weekly, so the next occurrence is a week out
  expect(scheduledEndTime).toBeAfter(dayjs().add(6, 'day').toDate())
})

test('the starter is a member of the stand-up they start and can answer without joining', async () => {
  for (const rrule of [undefined, immediateRrule()]) {
    const {userId, teamId, cookie} = await signUp()
    const {meeting} = await startStandup({cookie}, teamId, rrule)

    const answered = await sendPublic({
      query: UPSERT,
      variables: {
        meetingId: meeting.id,
        promptId: meeting.prompts[0].id,
        content: paragraph('Started it, answered it')
      },
      cookie
    })
    expect(answered.errors).toBeUndefined()

    const members = await getKysely()
      .selectFrom('MeetingMember')
      .select('userId')
      .where('meetingId', '=', meeting.id)
      .execute()
    expect(members).toEqual([{userId}])
  }
})

test('a recurring standup inherits the series template and skips an inactive one', async () => {
  const pg = getKysely()
  const {userId, teamId, cookie} = await signUp()
  const created = await sendPublic({
    query: ADD_TEAM_PROMPT_TEMPLATE,
    variables: {teamId, parentTemplateId: ENTERPRISE_TEMPLATE_ID},
    cookie
  })
  const {id: customTemplateId} = created.data.addPromptTemplate.template

  const series = await pg
    .insertInto('MeetingSeries')
    .values({
      meetingType: 'teamPrompt',
      title: 'Daily Standup',
      recurrenceRule: RRULE,
      duration: 24 * 60,
      teamId,
      facilitatorId: userId,
      templateId: customTemplateId
    })
    .returning('id')
    .executeTakeFirstOrThrow()

  const first = await sendPublic({
    query: START_SERIES_NOW,
    variables: {meetingSeriesId: MeetingSeriesId.join(series.id)},
    cookie
  })
  expect(first.errors).toBeUndefined()
  expect(first.data.startMeetingSeriesNow.meeting.template.id).toBe(customTemplateId)
  expect(first.data.startMeetingSeriesNow.meeting.prompts).toHaveLength(3)

  await sendPublic({
    query: END_TEAM_PROMPT,
    variables: {meetingId: first.data.startMeetingSeriesNow.meeting.id},
    cookie
  })
  await pg
    .updateTable('MeetingTemplate')
    .set({isActive: false})
    .where('id', '=', customTemplateId)
    .execute()

  const second = await sendPublic({
    query: START_SERIES_NOW,
    variables: {meetingSeriesId: MeetingSeriesId.join(series.id)},
    cookie
  })
  expect(second.errors).toBeUndefined()
  expect(second.data.startMeetingSeriesNow.meeting.template.id).toBe(ENTERPRISE_TEMPLATE_ID)
})

test('an answer is a private draft until shared', async () => {
  const {owner, meeting} = await startTemplatedStandup()
  const [workingOn] = meeting.prompts
  const teammate = await addTeammate(owner.teamId)
  await joinMeeting({bearerToken: teammate.bearerToken}, meeting.id)

  const draft = await sendPublic({
    query: UPSERT,
    variables: {
      meetingId: meeting.id,
      promptId: workingOn.id,
      content: paragraph('Shipped the billing fix')
    },
    cookie: owner.cookie
  })
  expect(draft.errors).toBeUndefined()
  expect(draft.data.upsertTeamPromptResponse.teamPromptResponse).toMatchObject({
    promptId: workingOn.id,
    sharedAt: null,
    plaintextContent: 'Shipped the billing fix'
  })

  const asTeammate = await sendPublic({
    query: MEETING_RESPONSES,
    variables: {meetingId: meeting.id},
    bearerToken: teammate.bearerToken
  })
  expect(asTeammate.data.viewer.meeting.responses).toEqual([])
  expect(asTeammate.data.viewer.meeting.responseCount).toBe(0)

  const ownerTeamMemberId = TeamMemberId.join(owner.teamId, owner.userId)
  const responsesPhase = asTeammate.data.viewer.meeting.phases.find((phase: any) => phase.stages)
  const ownerStage = responsesPhase.stages.find(
    (stage: any) => stage.teamMemberId === ownerTeamMemberId
  )
  expect(ownerStage.responses).toEqual([])

  const asOwner = await sendPublic({
    query: MEETING_RESPONSES,
    variables: {meetingId: meeting.id},
    cookie: owner.cookie
  })
  expect(asOwner.data.viewer.meeting.responses).toEqual([
    expect.objectContaining({
      userId: owner.userId,
      promptId: workingOn.id,
      sharedAt: null,
      plaintextContent: 'Shipped the billing fix'
    })
  ])
})

test('sharing publishes every non-empty answer once', async () => {
  const {owner, meeting} = await startTemplatedStandup()
  const [workingOn, , next] = meeting.prompts
  await sendPublic({
    query: UPSERT,
    variables: {
      meetingId: meeting.id,
      promptId: workingOn.id,
      content: paragraph('Closed 3 tickets')
    },
    cookie: owner.cookie
  })
  await sendPublic({
    query: UPSERT,
    variables: {meetingId: meeting.id, promptId: next.id, content: paragraph('Start the audit')},
    cookie: owner.cookie
  })

  const shared = await sendPublic({
    query: SHARE,
    variables: {meetingId: meeting.id},
    cookie: owner.cookie
  })
  expect(shared.errors).toBeUndefined()
  const {responses} = shared.data.shareTeamPromptResponses
  expect(responses).toHaveLength(2)
  const sharedAt = responses[0].sharedAt
  expect(sharedAt).not.toBeNull()
  expect(responses.every((response: any) => response.sharedAt === sharedAt)).toBe(true)

  const reshared = await sendPublic({
    query: SHARE,
    variables: {meetingId: meeting.id},
    cookie: owner.cookie
  })
  expect(reshared.errors).toBeUndefined()
  expect(reshared.data.shareTeamPromptResponses.responses).toEqual(responses)
})

test('editing a shared answer stays shared', async () => {
  const {owner, meeting} = await startTemplatedStandup()
  const [workingOn] = meeting.prompts
  const teammate = await addTeammate(owner.teamId)
  await joinMeeting({bearerToken: teammate.bearerToken}, meeting.id)

  await sendPublic({
    query: UPSERT,
    variables: {
      meetingId: meeting.id,
      promptId: workingOn.id,
      content: paragraph('Shipped the parser')
    },
    cookie: owner.cookie
  })
  const shared = await sendPublic({
    query: SHARE,
    variables: {meetingId: meeting.id},
    cookie: owner.cookie
  })
  const sharedAt = shared.data.shareTeamPromptResponses.responses[0].sharedAt

  const edited = await sendPublic({
    query: UPSERT,
    variables: {
      meetingId: meeting.id,
      promptId: workingOn.id,
      content: paragraph('Shipped the parser and the lexer')
    },
    cookie: owner.cookie
  })
  expect(edited.errors).toBeUndefined()
  expect(edited.data.upsertTeamPromptResponse.teamPromptResponse.sharedAt).toBe(sharedAt)

  const asTeammate = await sendPublic({
    query: MEETING_RESPONSES,
    variables: {meetingId: meeting.id},
    bearerToken: teammate.bearerToken
  })
  const ownerResponse = asTeammate.data.viewer.meeting.responses.find(
    (response: any) => response.userId === owner.userId
  )
  expect(ownerResponse.plaintextContent).toBe('Shipped the parser and the lexer')
})

test('an empty document clears and unshares the answer without deleting the row', async () => {
  const {owner, meeting} = await startTemplatedStandup()
  const [workingOn, stuck] = meeting.prompts
  const draft = await sendPublic({
    query: UPSERT,
    variables: {
      meetingId: meeting.id,
      promptId: workingOn.id,
      content: paragraph('Done with onboarding')
    },
    cookie: owner.cookie
  })
  const responseId = draft.data.upsertTeamPromptResponse.teamPromptResponse.id
  await sendPublic({
    query: UPSERT,
    variables: {meetingId: meeting.id, promptId: stuck.id, content: paragraph('Waiting on review')},
    cookie: owner.cookie
  })
  await sendPublic({query: SHARE, variables: {meetingId: meeting.id}, cookie: owner.cookie})

  const cleared = await sendPublic({
    query: UPSERT,
    variables: {meetingId: meeting.id, promptId: workingOn.id, content: EMPTY_DOC},
    cookie: owner.cookie
  })
  expect(cleared.errors).toBeUndefined()
  const {teamPromptResponse} = cleared.data.upsertTeamPromptResponse
  expect(teamPromptResponse.id).toBe(responseId)
  expect(teamPromptResponse.sharedAt).toBeNull()
  expect(JSON.parse(teamPromptResponse.content)).toEqual({type: 'doc', content: []})

  const rows = await getKysely()
    .selectFrom('TeamPromptResponse')
    .selectAll()
    .where('meetingId', '=', meeting.id)
    .where('userId', '=', owner.userId)
    .execute()
  expect(rows).toHaveLength(2)
})

test('rejects a prompt that is not part of the meeting, an ended meeting, a non-member', async () => {
  const {owner, meeting} = await startTemplatedStandup()
  const [workingOn] = meeting.prompts

  const foreign = await sendPublic({
    query: UPSERT,
    variables: {
      meetingId: meeting.id,
      promptId: 'teamPromptTemplate:workingOnPrompt',
      content: paragraph('nope')
    },
    cookie: owner.cookie
  })
  expect(foreign.errors).toEqual([
    expect.objectContaining({message: 'Prompt is not part of this meeting'})
  ])

  const outsider = await signUp()
  const intruder = await sendPublic({
    query: UPSERT,
    variables: {meetingId: meeting.id, promptId: workingOn.id, content: paragraph('intruder')},
    cookie: outsider.cookie
  })
  expect(intruder.errors).toEqual([
    expect.objectContaining({message: expect.stringMatching('Viewer is not meeting member')})
  ])

  await sendPublic({
    query: END_TEAM_PROMPT,
    variables: {meetingId: meeting.id},
    cookie: owner.cookie
  })
  const ended = await sendPublic({
    query: UPSERT,
    variables: {meetingId: meeting.id, promptId: workingOn.id, content: paragraph('late')},
    cookie: owner.cookie
  })
  expect(ended.errors).toEqual([expect.objectContaining({message: 'Meeting already ended'})])
})

test('sharing with nothing written is rejected', async () => {
  const {owner, meeting} = await startTemplatedStandup()
  const res = await sendPublic({
    query: SHARE,
    variables: {meetingId: meeting.id},
    cookie: owner.cookie
  })
  expect(res.errors).toEqual([
    expect.objectContaining({message: 'Answer at least one prompt to share'})
  ])
})

test('mentions notify when an answer becomes visible, never from a draft', async () => {
  const {owner, meeting} = await startTemplatedStandup()
  const [workingOn] = meeting.prompts
  const teammate = await addTeammate(owner.teamId)
  await joinMeeting({bearerToken: teammate.bearerToken}, meeting.id)
  const otherTeammate = await addTeammate(owner.teamId)
  await joinMeeting({bearerToken: otherTeammate.bearerToken}, meeting.id)

  await sendPublic({
    query: UPSERT,
    variables: {
      meetingId: meeting.id,
      promptId: workingOn.id,
      content: paragraphWithMention('Shipped the parser with ', teammate.userId, 'Teammate')
    },
    cookie: owner.cookie
  })
  const draftNotifications = await getKysely()
    .selectFrom('Notification')
    .select(['type', 'userId'])
    .where('meetingId', '=', meeting.id)
    .execute()
  expect(draftNotifications).toEqual([])

  const shared = await sendPublic({
    query: SHARE,
    variables: {meetingId: meeting.id},
    cookie: owner.cookie
  })
  expect(shared.errors).toBeUndefined()
  const afterShare = await getKysely()
    .selectFrom('Notification')
    .select(['type', 'userId'])
    .where('meetingId', '=', meeting.id)
    .execute()
  expect(afterShare).toEqual([{type: 'RESPONSE_MENTIONED', userId: teammate.userId}])

  const reshared = await sendPublic({
    query: UPSERT,
    variables: {
      meetingId: meeting.id,
      promptId: workingOn.id,
      content: paragraphWithMentions('Shipped the parser with ', [
        {userId: teammate.userId, label: 'Teammate'},
        {userId: otherTeammate.userId, label: 'Other'}
      ])
    },
    cookie: owner.cookie
  })
  expect(reshared.errors).toBeUndefined()
  const afterEdit = await getKysely()
    .selectFrom('Notification')
    .select(['type', 'userId'])
    .where('meetingId', '=', meeting.id)
    .execute()
  expect(afterEdit).toEqual(
    expect.arrayContaining([
      {type: 'RESPONSE_MENTIONED', userId: teammate.userId},
      {type: 'RESPONSE_MENTIONED', userId: otherTeammate.userId}
    ])
  )
  expect(afterEdit).toHaveLength(2)
})

test('an answer that mentions someone outside the team notifies only the teammate', async () => {
  const {owner, meeting} = await startTemplatedStandup()
  const [workingOn] = meeting.prompts
  const teammate = await addTeammate(owner.teamId)
  await joinMeeting({bearerToken: teammate.bearerToken}, meeting.id)
  const outsider = await signUp()

  await sendPublic({
    query: UPSERT,
    variables: {
      meetingId: meeting.id,
      promptId: workingOn.id,
      content: paragraphWithMentions('Shipped the parser with ', [
        {userId: teammate.userId, label: 'Teammate'},
        {userId: outsider.userId, label: 'Outsider'}
      ])
    },
    cookie: owner.cookie
  })
  const shared = await sendPublic({
    query: SHARE,
    variables: {meetingId: meeting.id},
    cookie: owner.cookie
  })

  expect(shared.errors).toBeUndefined()
  const meetingNotifications = await getKysely()
    .selectFrom('Notification')
    .select(['type', 'userId'])
    .where('meetingId', '=', meeting.id)
    .execute()
  expect(meetingNotifications).toEqual([{type: 'RESPONSE_MENTIONED', userId: teammate.userId}])
})

test('a draft never leaves the meeting: the count and the summary page only see shared answers', async () => {
  const {owner, meeting} = await startTemplatedStandup()
  const [workingOn, stuckOn] = meeting.prompts
  const teammate = await addTeammate(owner.teamId)
  await joinMeeting({bearerToken: teammate.bearerToken}, meeting.id)

  const ownerAnswers = [
    {promptId: stuckOn.id, content: paragraph('Waiting on the vendor sandbox')},
    {promptId: workingOn.id, content: paragraph('Shipped the billing fix')}
  ]
  for (const {promptId, content} of ownerAnswers) {
    const saved = await sendPublic({
      query: UPSERT,
      variables: {meetingId: meeting.id, promptId, content},
      cookie: owner.cookie
    })
    expect(saved.errors).toBeUndefined()
  }
  const shared = await sendPublic({
    query: SHARE,
    variables: {meetingId: meeting.id},
    cookie: owner.cookie
  })
  expect(shared.errors).toBeUndefined()

  const draft = await sendPublic({
    query: UPSERT,
    variables: {
      meetingId: meeting.id,
      promptId: workingOn.id,
      content: paragraph('Unshared secret draft')
    },
    bearerToken: teammate.bearerToken
  })
  expect(draft.errors).toBeUndefined()

  const counted = await sendPublic({
    query: MEETING_RESPONSES,
    variables: {meetingId: meeting.id},
    cookie: owner.cookie
  })
  expect(counted.data.viewer.meeting.responseCount).toBe(1)

  const ended = await sendPublic({
    query: END_TEAM_PROMPT,
    variables: {meetingId: meeting.id},
    cookie: owner.cookie
  })
  expect(ended.errors).toBeUndefined()

  const summaryText = await waitForSummaryText(meeting.id, 'Waiting on the vendor sandbox')
  expect(summaryText).toContain('Shipped the billing fix')
  expect(summaryText).toContain('Waiting on the vendor sandbox')
  expect(summaryText).not.toContain('Unshared secret draft')
  expect(summaryText.indexOf('Shipped the billing fix')).toBeLessThan(
    summaryText.indexOf('Waiting on the vendor sandbox')
  )
}, 30000)

test('a draft cannot be reacted to until it is shared', async () => {
  const {owner, meeting} = await startTemplatedStandup()
  const [workingOn] = meeting.prompts
  const teammate = await addTeammate(owner.teamId)
  await joinMeeting({bearerToken: teammate.bearerToken}, meeting.id)

  const draft = await sendPublic({
    query: UPSERT,
    variables: {
      meetingId: meeting.id,
      promptId: workingOn.id,
      content: paragraph('Shipped the billing fix')
    },
    cookie: owner.cookie
  })
  const reactableId = draft.data.upsertTeamPromptResponse.teamPromptResponse.id
  const react = () =>
    sendPublic({
      query: ADD_REACTJI,
      variables: {meetingId: meeting.id, reactableId},
      bearerToken: teammate.bearerToken
    })

  const onDraft = await react()
  expect(onDraft.errors?.[0]?.message).toBe('Item does not exist')

  await sendPublic({query: SHARE, variables: {meetingId: meeting.id}, cookie: owner.cookie})
  const onShared = await react()
  expect(onShared.errors).toBeUndefined()
})

const UPDATE_MEETING_TEMPLATE = `
  mutation UpdateMeetingTemplate(
    $meetingId: ID!
    $templateId: ID!
    $applyToSeries: Boolean
    $clearTeamPromptResponses: Boolean
  ) {
    updateMeetingTemplate(
      meetingId: $meetingId
      templateId: $templateId
      applyToSeries: $applyToSeries
      clearTeamPromptResponses: $clearTeamPromptResponses
    ) {
      meeting {
        id
        ... on TeamPromptMeeting {
          template {
            id
          }
          prompts {
            id
          }
        }
      }
    }
  }
`

const cloneStandupTemplate = async (auth: {cookie: string}, teamId: string) => {
  const created = await sendPublic({
    query: ADD_TEAM_PROMPT_TEMPLATE,
    variables: {teamId, parentTemplateId: ENTERPRISE_TEMPLATE_ID},
    ...auth
  })
  expect(created.errors).toBeUndefined()
  return created.data.addPromptTemplate.template as {id: string; prompts: {id: string}[]}
}

const switchTemplate = (
  auth: {cookie?: string; bearerToken?: string},
  variables: {
    meetingId: string
    templateId: string
    applyToSeries?: boolean
    clearTeamPromptResponses?: boolean
  }
) => sendPublic({query: UPDATE_MEETING_TEMPLATE, variables, ...auth})

const discussionIdFor = async (meetingId: string, userId: string) => {
  const {phases} = await getKysely()
    .selectFrom('NewMeeting')
    .select('phases')
    .where('id', '=', meetingId)
    .executeTakeFirstOrThrow()
  const stages = (phases as {stages: {teamMemberId: string; discussionId: string}[]}[])[0]!.stages
  return stages.find(({teamMemberId}) => teamMemberId.startsWith(`${userId}::`))!.discussionId
}

test('a stand-up switches to a template made after it started and shows its questions', async () => {
  const {owner, meeting} = await startTemplatedStandup()
  const template = await cloneStandupTemplate({cookie: owner.cookie}, owner.teamId)
  const res = await switchTemplate(
    {cookie: owner.cookie},
    {meetingId: meeting.id, templateId: template.id}
  )
  expect(res.errors).toBeUndefined()
  const switched = res.data.updateMeetingTemplate.meeting
  expect(switched.template.id).toBe(template.id)
  expect(switched.prompts.map(({id}: {id: string}) => id)).toEqual(
    template.prompts.map(({id}) => id)
  )
})

test('switching refuses while anyone has an answer, then clears drafts on confirm and notes threads with replies', async () => {
  const {owner, meeting} = await startTemplatedStandup()
  const [workingOn] = meeting.prompts
  const teammate = await addTeammate(owner.teamId)
  await joinMeeting({bearerToken: teammate.bearerToken}, meeting.id)
  await sendPublic({
    query: UPSERT,
    variables: {meetingId: meeting.id, promptId: workingOn.id, content: paragraph('Shipped it')},
    cookie: owner.cookie
  })
  await sendPublic({query: SHARE, variables: {meetingId: meeting.id}, cookie: owner.cookie})
  await sendPublic({
    query: UPSERT,
    variables: {meetingId: meeting.id, promptId: workingOn.id, content: paragraph('Secret draft')},
    bearerToken: teammate.bearerToken
  })
  const ownerDiscussionId = await discussionIdFor(meeting.id, owner.userId)
  const teammateDiscussionId = await discussionIdFor(meeting.id, teammate.userId)
  await getKysely()
    .insertInto('Comment')
    .values({
      id: randomUUIDv7(),
      discussionId: ownerDiscussionId,
      content: paragraph('Nice work'),
      plaintextContent: 'Nice work',
      createdBy: teammate.userId,
      threadSortOrder: 0
    })
    .execute()
  const template = await cloneStandupTemplate({cookie: owner.cookie}, owner.teamId)

  const refused = await switchTemplate(
    {cookie: owner.cookie},
    {meetingId: meeting.id, templateId: template.id}
  )
  expect(refused.errors?.[0]?.extensions?.code).toBe('CONFLICT')
  expect(refused.errors?.[0]?.extensions?.answeredCount).toBe(2)

  const cleared = await switchTemplate(
    {cookie: owner.cookie},
    {meetingId: meeting.id, templateId: template.id, clearTeamPromptResponses: true}
  )
  expect(cleared.errors).toBeUndefined()
  const pg = getKysely()
  const remaining = await pg
    .selectFrom('TeamPromptResponse')
    .select('id')
    .where('meetingId', '=', meeting.id)
    .execute()
  expect(remaining).toHaveLength(0)
  const ownerThread = await pg
    .selectFrom('Comment')
    .select(['createdBy', 'plaintextContent'])
    .where('discussionId', '=', ownerDiscussionId)
    .orderBy('threadSortOrder')
    .execute()
  expect(ownerThread).toHaveLength(2)
  expect(ownerThread[1]!.createdBy).toBe('parabolAIUser')
  expect(ownerThread[1]!.plaintextContent).toContain(
    'so the answer these replies were about was cleared'
  )
  const teammateThread = await pg
    .selectFrom('Comment')
    .select('id')
    .where('discussionId', '=', teammateDiscussionId)
    .execute()
  expect(teammateThread).toHaveLength(0)
})

const NOTIFICATION_COUNT_PAYLOADS = `
  subscription NotificationCountPayloads {
    notificationSubscription {
      fieldName
      SetNotificationStatusPayload { notifications { id } user { id unreadNotificationCount } }
    }
  }
`

test('clearing the answers sends the new count to the people they mentioned, and nobody else', async () => {
  const {owner, meeting} = await startTemplatedStandup()
  const [workingOn] = meeting.prompts
  const teammate = await addTeammate(owner.teamId)
  await joinMeeting({bearerToken: teammate.bearerToken}, meeting.id)
  const bystander = await addTeammate(owner.teamId)
  await joinMeeting({bearerToken: bystander.bearerToken}, meeting.id)
  await sendPublic({
    query: UPSERT,
    variables: {
      meetingId: meeting.id,
      promptId: workingOn.id,
      content: paragraphWithMention('Shipped the parser with ', teammate.userId, 'Teammate')
    },
    cookie: owner.cookie
  })
  await sendPublic({query: SHARE, variables: {meetingId: meeting.id}, cookie: owner.cookie})
  const mentionRowsFor = (userId: string) =>
    getKysely()
      .selectFrom('Notification')
      .select('status')
      .where('userId', '=', userId)
      .where('type', '=', 'RESPONSE_MENTIONED')
      .execute()
  expect(await mentionRowsFor(teammate.userId)).toEqual([{status: 'UNREAD'}])
  const teammateSocket = await subscribeToNotifications(
    teammate.bearerToken,
    NOTIFICATION_COUNT_PAYLOADS
  )
  const bystanderSocket = await subscribeToNotifications(
    bystander.bearerToken,
    NOTIFICATION_COUNT_PAYLOADS
  )
  const template = await cloneStandupTemplate({cookie: owner.cookie}, owner.teamId)

  const cleared = await switchTemplate(
    {cookie: owner.cookie},
    {meetingId: meeting.id, templateId: template.id, clearTeamPromptResponses: true}
  )

  expect(cleared.errors).toBeUndefined()
  const teammateCountPayload = await waitForNotificationPayload(
    teammateSocket.waitFor,
    'SetNotificationStatusPayload'
  )
  expect(teammateCountPayload).toEqual({
    notifications: [],
    user: {id: teammate.userId, unreadNotificationCount: 0}
  })
  expect(
    await waitForNotificationPayload(
      bystanderSocket.waitFor,
      'SetNotificationStatusPayload',
      () => true,
      1000
    )
  ).toBeNull()
  expect(await mentionRowsFor(teammate.userId)).toEqual([])
  teammateSocket.socket.close()
  bystanderSocket.socket.close()
})

test('applyToSeries changes the series template only when asked', async () => {
  const owner = await signUp()
  const {meeting, meetingSeries} = await startStandup(
    {cookie: owner.cookie},
    owner.teamId,
    immediateRrule()
  )
  const seriesTemplateId = async () =>
    (
      await getKysely()
        .selectFrom('MeetingSeries')
        .select('templateId')
        .where('id', '=', MeetingSeriesId.split(meetingSeries.id))
        .executeTakeFirstOrThrow()
    ).templateId
  const first = await cloneStandupTemplate({cookie: owner.cookie}, owner.teamId)
  const second = await cloneStandupTemplate({cookie: owner.cookie}, owner.teamId)

  await switchTemplate({cookie: owner.cookie}, {meetingId: meeting.id, templateId: first.id})
  expect(await seriesTemplateId()).toBe(ENTERPRISE_TEMPLATE_ID)
  await switchTemplate(
    {cookie: owner.cookie},
    {meetingId: meeting.id, templateId: second.id, applyToSeries: true}
  )
  expect(await seriesTemplateId()).toBe(second.id)
})

test('switching rejects a template from another org and an ended meeting', async () => {
  const {owner, meeting} = await startTemplatedStandup()
  const outsider = await signUp()
  const foreign = await cloneStandupTemplate({cookie: outsider.cookie}, outsider.teamId)
  const foreignRes = await switchTemplate(
    {cookie: owner.cookie},
    {meetingId: meeting.id, templateId: foreign.id}
  )
  expect(foreignRes.errors?.[0]?.extensions?.code).toBe('NOT_FOUND')

  await sendPublic({
    query: END_TEAM_PROMPT,
    variables: {meetingId: meeting.id},
    cookie: owner.cookie
  })
  const own = await cloneStandupTemplate({cookie: owner.cookie}, owner.teamId)
  const endedRes = await switchTemplate(
    {cookie: owner.cookie},
    {meetingId: meeting.id, templateId: own.id}
  )
  expect(endedRes.errors?.[0]?.extensions?.code).toBe('CONFLICT')
})

const addBorrowerTeam = async (orgId: string) => {
  const borrowerTeamId = randomUUIDv7()
  await getKysely()
    .insertInto('Team')
    .values({id: borrowerTeamId, name: `Team ${borrowerTeamId}`, orgId})
    .execute()
  return borrowerTeamId
}

const addEndedStandupMeeting = (teamId: string, templateId: string, facilitatorUserId: string) =>
  getKysely()
    .insertInto('NewMeeting')
    .values({
      id: randomUUIDv7(),
      teamId,
      templateId,
      meetingType: 'teamPrompt',
      name: 'Standup #1',
      meetingCount: 0,
      meetingNumber: 1,
      facilitatorUserId,
      facilitatorStageId: 'stage1',
      phases: JSON.stringify([{id: 'phase1', phaseType: 'RESPONSES', stages: [{id: 'stage1'}]}]),
      endedAt: new Date()
    })
    .execute()

const addStandupSeries = async (teamId: string, templateId: string, facilitatorId: string) => {
  const series = await getKysely()
    .insertInto('MeetingSeries')
    .values({
      meetingType: 'teamPrompt',
      title: 'Daily Standup',
      recurrenceRule: RRULE,
      duration: 24 * 60,
      teamId,
      facilitatorId,
      templateId
    })
    .returning('id')
    .executeTakeFirstOrThrow()
  return series.id
}

test('downscoping a template another team used moves the owning team onto the clone', async () => {
  const pg = getKysely()
  const {userId, teamId, orgId, cookie} = await signUp()
  const created = await sendPublic({
    query: ADD_TEAM_PROMPT_TEMPLATE,
    variables: {teamId, parentTemplateId: ENTERPRISE_TEMPLATE_ID},
    cookie
  })
  const {id: templateId} = created.data.addPromptTemplate.template
  await selectTemplate({cookie}, teamId, templateId)
  const seriesId = await addStandupSeries(teamId, templateId, userId)
  const cancelledSeriesId = await addStandupSeries(teamId, templateId, userId)
  await pg
    .updateTable('MeetingSeries')
    .set({cancelledAt: new Date()})
    .where('id', '=', cancelledSeriesId)
    .execute()
  await addEndedStandupMeeting(await addBorrowerTeam(orgId), templateId, userId)

  const downscoped = await sendPublic({
    query: UPDATE_TEMPLATE_SCOPE,
    variables: {templateId, scope: 'TEAM'},
    cookie
  })
  expect(downscoped.errors).toBeUndefined()
  const clonedTemplateId = downscoped.data.updateTemplateScope.clonedTemplate.id
  expect(clonedTemplateId).not.toBe(templateId)

  const settings = await pg
    .selectFrom('MeetingSettings')
    .select('selectedTemplateId')
    .where('teamId', '=', teamId)
    .where('meetingType', '=', 'teamPrompt')
    .executeTakeFirstOrThrow()
  expect(settings.selectedTemplateId).toBe(clonedTemplateId)
  const cancelledSeries = await pg
    .selectFrom('MeetingSeries')
    .select('templateId')
    .where('id', '=', cancelledSeriesId)
    .executeTakeFirstOrThrow()
  expect(cancelledSeries.templateId).toBe(clonedTemplateId)

  const next = await sendPublic({
    query: START_SERIES_NOW,
    variables: {meetingSeriesId: MeetingSeriesId.join(seriesId)},
    cookie
  })
  expect(next.errors).toBeUndefined()
  expect(next.data.startMeetingSeriesNow.meeting.template.id).toBe(clonedTemplateId)
  expect(next.data.startMeetingSeriesNow.meeting.prompts).toHaveLength(3)
})

test('a template on another team recurring stand-up cannot be downscoped', async () => {
  const pg = getKysely()
  const {userId, teamId, orgId, cookie} = await signUp()
  const created = await sendPublic({
    query: ADD_TEAM_PROMPT_TEMPLATE,
    variables: {teamId, parentTemplateId: ENTERPRISE_TEMPLATE_ID},
    cookie
  })
  const {id: templateId} = created.data.addPromptTemplate.template
  const borrowerTeamId = await addBorrowerTeam(orgId)
  await addEndedStandupMeeting(borrowerTeamId, templateId, userId)
  const borrowerSeriesId = await addStandupSeries(borrowerTeamId, templateId, userId)

  const refused = await sendPublic({
    query: UPDATE_TEMPLATE_SCOPE,
    variables: {templateId, scope: 'TEAM'},
    cookie
  })
  expect(refused.errors).toEqual([
    expect.objectContaining({message: "Another team's recurring meeting uses this template"})
  ])

  const template = await pg
    .selectFrom('MeetingTemplate')
    .select(['isActive', 'scope'])
    .where('id', '=', templateId)
    .executeTakeFirstOrThrow()
  expect(template).toEqual({isActive: true, scope: 'ORGANIZATION'})
  const borrowerSeries = await pg
    .selectFrom('MeetingSeries')
    .select('templateId')
    .where('id', '=', borrowerSeriesId)
    .executeTakeFirstOrThrow()
  expect(borrowerSeries.templateId).toBe(templateId)

  await pg
    .updateTable('MeetingSeries')
    .set({cancelledAt: new Date()})
    .where('id', '=', borrowerSeriesId)
    .execute()
  const allowed = await sendPublic({
    query: UPDATE_TEMPLATE_SCOPE,
    variables: {templateId, scope: 'TEAM'},
    cookie
  })
  expect(allowed.errors).toBeUndefined()
  expect(allowed.data.updateTemplateScope.clonedTemplate.id).not.toBe(templateId)
})

test('a template downscoped to another team cannot be selected or started', async () => {
  const [owner, outsider] = await Promise.all([signUp(), signUp()])
  const created = await sendPublic({
    query: ADD_TEAM_PROMPT_TEMPLATE,
    variables: {teamId: owner.teamId},
    cookie: owner.cookie
  })
  const {id: templateId} = created.data.addPromptTemplate.template
  const downscoped = await sendPublic({
    query: UPDATE_TEMPLATE_SCOPE,
    variables: {templateId, scope: 'TEAM'},
    cookie: owner.cookie
  })
  expect(downscoped.data.updateTemplateScope.template.scope).toBe('TEAM')

  const selected = await sendPublic({
    query: SELECT_TEMPLATE,
    variables: {teamId: outsider.teamId, selectedTemplateId: templateId},
    cookie: outsider.cookie
  })
  expect(selected.errors?.[0]).toMatchObject({
    message: 'Template is scoped to team',
    extensions: {code: 'FORBIDDEN'}
  })
  const {meeting} = await startStandup({cookie: outsider.cookie}, outsider.teamId)
  expect(meeting.template.id).toBe(ENTERPRISE_TEMPLATE_ID)
})

const TEAM_STANDUP_COUNTS = `
  subscription TeamStandupCounts {
    teamSubscription {
      fieldName
      ShareTeamPromptResponsesPayload {
        meeting { id responseCount }
        responses { id userId sharedAt }
      }
      UpsertTeamPromptResponsePayload {
        meeting { id responseCount }
        teamPromptResponse { id userId sharedAt }
      }
    }
  }
`
const teamFieldNameOf = (message: {payload?: any}) =>
  message.payload?.data?.teamSubscription?.fieldName

test('the team hears a shared standup answer and an emptied one, never a draft or an edit', async () => {
  const {owner, meeting} = await startTemplatedStandup()
  const teammate = await addTeammate(owner.teamId)
  const {socket, waitFor} = await subscribeToNotifications(
    teammate.bearerToken,
    TEAM_STANDUP_COUNTS
  )
  const [workingOn] = meeting.prompts
  const answer = (content: string) =>
    sendPublic({
      query: UPSERT,
      variables: {meetingId: meeting.id, promptId: workingOn.id, content},
      cookie: owner.cookie
    })

  await answer(paragraph('Closed 3 tickets'))
  await sendPublic({query: SHARE, variables: {meetingId: meeting.id}, cookie: owner.cookie})
  const firstCountEvent = await waitFor((message) =>
    ['ShareTeamPromptResponsesPayload', 'UpsertTeamPromptResponsePayload'].includes(
      teamFieldNameOf(message)
    )
  )
  expect(teamFieldNameOf(firstCountEvent)).toBe('ShareTeamPromptResponsesPayload')
  expect(firstCountEvent.payload.data.teamSubscription.ShareTeamPromptResponsesPayload).toEqual({
    meeting: {id: meeting.id, responseCount: 1},
    responses: [{id: expect.any(String), userId: owner.userId, sharedAt: expect.any(String)}]
  })

  await answer(paragraph('Closed 4 tickets'))
  await answer(EMPTY_DOC)
  const firstUpsertEvent = await waitFor(
    (message) => teamFieldNameOf(message) === 'UpsertTeamPromptResponsePayload'
  )
  socket.close()
  expect(firstUpsertEvent.payload.data.teamSubscription.UpsertTeamPromptResponsePayload).toEqual({
    meeting: {id: meeting.id, responseCount: 0},
    teamPromptResponse: {id: expect.any(String), userId: owner.userId, sharedAt: null}
  })
})

test('sharing again with nothing new to share tells the team nothing', async () => {
  const {owner, meeting} = await startTemplatedStandup()
  const teammate = await addTeammate(owner.teamId)
  const {socket, waitFor, messages} = await subscribeToNotifications(
    teammate.bearerToken,
    TEAM_STANDUP_COUNTS
  )
  const [workingOn] = meeting.prompts
  const answer = (content: string) =>
    sendPublic({
      query: UPSERT,
      variables: {meetingId: meeting.id, promptId: workingOn.id, content},
      cookie: owner.cookie
    })
  const share = () =>
    sendPublic({query: SHARE, variables: {meetingId: meeting.id}, cookie: owner.cookie})

  await answer(paragraph('Closed 3 tickets'))
  await share()
  const secondShare = await share()
  expect(secondShare.errors).toBeUndefined()
  await answer(EMPTY_DOC)
  await waitFor((message) => teamFieldNameOf(message) === 'UpsertTeamPromptResponsePayload')
  socket.close()
  expect(
    messages.filter((message) => teamFieldNameOf(message) === 'ShareTeamPromptResponsesPayload')
  ).toHaveLength(1)
}, 60000)
