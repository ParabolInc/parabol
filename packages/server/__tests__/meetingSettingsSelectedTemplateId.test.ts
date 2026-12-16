import {readFileSync} from 'node:fs'
import path from 'node:path'
import {addResolversToSchema} from '@graphql-tools/schema'
import {buildSchema, execute, parse} from 'graphql'
import PokerMeetingSettings from '../graphql/public/types/PokerMeetingSettings'
import RetrospectiveMeetingSettings from '../graphql/public/types/RetrospectiveMeetingSettings'
import TeamPromptMeetingSettings from '../graphql/public/types/TeamPromptMeetingSettings'

jest.mock('../postgres/getKysely', () => {
  const set = jest.fn(() => ({where: () => ({execute: async () => []})}))
  const kysely = {updateTable: () => ({set})}
  return {__esModule: true, default: () => kysely, set}
})

const {set: settingsUpdate} = jest.requireMock('../postgres/getKysely') as {
  set: jest.Mock<unknown, [{selectedTemplateId: string}]>
}

const schema = addResolversToSchema({
  schema: buildSchema(
    readFileSync(path.join(__dirname, '../graphql/public/schema.graphql'), 'utf8')
  ),
  resolvers: {RetrospectiveMeetingSettings, PokerMeetingSettings, TeamPromptMeetingSettings}
})

const templates = [
  {id: 'workingStuckTemplate', type: 'retrospective', isActive: true},
  {id: 'estimatedEffortTemplate', type: 'poker', isActive: true},
  {id: 'enterpriseDailyStandupTemplate', type: 'teamPrompt', isActive: true},
  {id: 'activeTeamTemplate', type: 'retrospective', isActive: true},
  {id: 'removedTeamTemplate', type: 'retrospective', isActive: false}
]
const loadTemplate = async (templateId: string) =>
  templates.find((template) => template.id === templateId)
const dataLoader = {
  get: (name: string) => {
    if (name !== 'meetingTemplates') throw new Error(`unexpected loader ${name}`)
    return {load: loadTemplate, loadNonNull: loadTemplate}
  }
}

const settingsTypes = [
  ['RetrospectiveMeetingSettings', 'retrospective', 'workingStuckTemplate'],
  ['PokerMeetingSettings', 'poker', 'estimatedEffortTemplate'],
  ['TeamPromptMeetingSettings', 'teamPrompt', 'enterpriseDailyStandupTemplate']
] as const

type SettingsType = (typeof settingsTypes)[number][0]
type MeetingType = (typeof settingsTypes)[number][1]
type SettingsResult = {selectedTemplateId: string; selectedTemplate?: {id: string}}

const querySettings = async (
  settingsType: SettingsType,
  meetingType: MeetingType,
  selectedTemplateId: string | null,
  selection: string
) => {
  const settingsRow = {id: 'settings1', teamId: 'team1', meetingType, selectedTemplateId}
  const result = await execute({
    schema,
    document: parse(
      `query { viewer { teams { meetingSettings(meetingType: ${meetingType}) { ... on ${settingsType} { ${selection} } } } } }`
    ),
    rootValue: {viewer: {teams: [{meetingSettings: () => settingsRow}]}},
    contextValue: {dataLoader}
  })
  expect(result.errors).toBeUndefined()
  return (result.data as {viewer: {teams: {meetingSettings: SettingsResult}[]}}).viewer.teams[0]!
    .meetingSettings
}

describe('selectedTemplateId', () => {
  beforeEach(() => {
    settingsUpdate.mockClear()
  })

  it.each(settingsTypes)(
    'resolves a %s with no selected template to its fallback',
    async (settingsType, meetingType, fallbackTemplateId) => {
      const settings = await querySettings(settingsType, meetingType, null, 'selectedTemplateId')
      expect(settings.selectedTemplateId).toBe(fallbackTemplateId)
      expect(settingsUpdate).toHaveBeenCalledWith({selectedTemplateId: fallbackTemplateId})
    }
  )

  it('agrees with selectedTemplate when the selected template was removed', async () => {
    const settings = await querySettings(
      'RetrospectiveMeetingSettings',
      'retrospective',
      'removedTeamTemplate',
      'selectedTemplateId selectedTemplate { id }'
    )
    expect(settings.selectedTemplateId).toBe('workingStuckTemplate')
    expect(settings.selectedTemplate?.id).toBe('workingStuckTemplate')
  })

  it('keeps an active selected template without writing to the settings', async () => {
    const settings = await querySettings(
      'RetrospectiveMeetingSettings',
      'retrospective',
      'activeTeamTemplate',
      'selectedTemplateId selectedTemplate { id }'
    )
    expect(settings.selectedTemplateId).toBe('activeTeamTemplate')
    expect(settings.selectedTemplate?.id).toBe('activeTeamTemplate')
    expect(settingsUpdate).not.toHaveBeenCalled()
  })
})
