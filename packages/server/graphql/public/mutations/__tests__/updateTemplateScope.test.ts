import type {GraphQLResolveInfo} from 'graphql'
import {SprintPokerDefaults} from 'parabol-client/types/constEnums'
import {getNewDataLoader} from '../../../../dataloader/getNewDataLoader'
import generateUID from '../../../../generateUID'
import getKysely from '../../../../postgres/getKysely'
import type {GQLContext} from '../../../graphql'
import updateTemplateScope from '../updateTemplateScope'

jest.mock('../../../../utils/publish', () => ({__esModule: true, default: jest.fn()}))

const pg = getKysely()
const orgId = `templateScopeOrg${generateUID()}`
const teamId = `templateScopeOwner${generateUID()}`
const borrowerTeamId = `templateScopeBorrower${generateUID()}`

const resolve = updateTemplateScope
if (typeof resolve !== 'function') throw new Error('resolver must be a function')

const shareWithTeamOnly = async (templateId: string) => {
  const context = {
    authToken: {sub: 'templateScopeViewer', tms: [teamId]},
    dataLoader: getNewDataLoader('updateTemplateScope.test'),
    socketId: 'socket1'
  } as GQLContext
  return resolve({}, {templateId, scope: 'TEAM'}, context, {} as GraphQLResolveInfo)
}

const addEmptyTemplateUsedByAnotherTeam = async (type: 'retrospective' | 'poker') => {
  const templateId = generateUID()
  await pg
    .insertInto('MeetingTemplate')
    .values({
      id: templateId,
      name: 'Shared template',
      teamId,
      orgId,
      type,
      scope: 'ORGANIZATION',
      mainCategory: 'retrospective',
      illustrationUrl: 'https://example.com/template.png'
    })
    .execute()
  await pg
    .insertInto('NewMeeting')
    .values({
      id: generateUID(),
      teamId: borrowerTeamId,
      templateId,
      meetingType: type,
      name: 'Meeting #1',
      meetingCount: 0,
      meetingNumber: 1,
      facilitatorStageId: 'stage1',
      phases: '[]'
    })
    .execute()
  return templateId
}

const getActiveTemplates = (templateId: string) =>
  pg
    .selectFrom('MeetingTemplate')
    .select(['id', 'scope'])
    .where('isActive', '=', true)
    .where(({eb, or}) => or([eb('id', '=', templateId), eb('parentTemplateId', '=', templateId)]))
    .execute()

const expectOneCopyFromParallelRequests = async (templateId: string) => {
  const results = await Promise.allSettled(
    Array.from({length: 10}, () => shareWithTeamOnly(templateId))
  )
  const errors = results.flatMap((result) => (result.status === 'rejected' ? [result.reason] : []))
  expect(errors).toEqual(
    Array(9).fill(
      expect.objectContaining({message: 'Template not found', extensions: {code: 'NOT_FOUND'}})
    )
  )
  const clonedTemplateId = results.find((result) => result.status === 'fulfilled')!.value
    .clonedTemplateId!
  expect(await getActiveTemplates(templateId)).toEqual([{id: clonedTemplateId, scope: 'TEAM'}])
  return clonedTemplateId
}

beforeAll(async () => {
  await pg.insertInto('Organization').values({id: orgId, name: 'Template Scope Org'}).execute()
  await pg
    .insertInto('Team')
    .values([
      {id: teamId, name: 'Owner Team', orgId},
      {id: borrowerTeamId, name: 'Borrower Team', orgId}
    ])
    .execute()
})

afterAll(async () => {
  await pg.deleteFrom('Organization').where('id', '=', orgId).execute()
  await pg.destroy()
})

test('parallel scope changes copy a retro template and its prompts once', async () => {
  const templateId = await addEmptyTemplateUsedByAnotherTeam('retrospective')
  const questions = ['What went well?', 'What should change?']
  await pg
    .insertInto('TemplatePrompt')
    .values(
      questions.map((question, idx) => ({
        id: generateUID(),
        teamId,
        templateId,
        sortOrder: String(idx),
        question,
        description: '',
        groupColor: '#66BC8C'
      }))
    )
    .execute()

  const clonedTemplateId = await expectOneCopyFromParallelRequests(templateId)

  const clonedPrompts = await getNewDataLoader('updateTemplateScope.test')
    .get('templatePromptsByTemplateId')
    .load(clonedTemplateId)
  expect(clonedPrompts.map(({question}) => question)).toEqual(questions)
})

test('parallel scope changes copy a poker template and its dimensions once', async () => {
  const templateId = await addEmptyTemplateUsedByAnotherTeam('poker')
  const dimensionNames = ['Effort', 'Risk']
  await pg
    .insertInto('TemplateDimension')
    .values(
      dimensionNames.map((name, idx) => ({
        id: generateUID(),
        teamId,
        templateId,
        scaleId: SprintPokerDefaults.DEFAULT_SCALE_ID,
        sortOrder: String(idx),
        name
      }))
    )
    .execute()

  const clonedTemplateId = await expectOneCopyFromParallelRequests(templateId)

  const clonedDimensions = await getNewDataLoader('updateTemplateScope.test')
    .get('templateDimensionsByTemplateId')
    .load(clonedTemplateId)
  expect(clonedDimensions.map(({name}) => name)).toEqual(dimensionNames)
})

test.each(['retrospective', 'poker'] as const)(
  'a %s template stays active when copying it fails',
  async (type) => {
    const templateId = await addEmptyTemplateUsedByAnotherTeam(type)

    await expect(shareWithTeamOnly(templateId)).rejects.toThrow('syntax error')

    expect(await getActiveTemplates(templateId)).toEqual([{id: templateId, scope: 'ORGANIZATION'}])
  }
)
