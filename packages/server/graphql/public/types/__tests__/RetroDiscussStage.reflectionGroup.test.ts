import type {GraphQLResolveInfo} from 'graphql'
import type {GQLContext} from '../../../graphql'
import RetroDiscussStage, {type DiscussStageSource} from '../RetroDiscussStage'

const promptsByTemplateId: Record<string, {id: string}[]> = {
  workingStuckTemplate: [{id: 'workingPrompt'}, {id: 'stuckPrompt'}]
}

const buildContext = (meetingPrompts: {id: string}[]) => {
  const loaders: Record<string, unknown> = {
    retroReflectionGroups: {load: async () => undefined},
    templatePromptsByMeetingId: {load: async () => meetingPrompts},
    templatePromptsByTemplateId: {load: async (id: string) => promptsByTemplateId[id] ?? []}
  }
  return {dataLoader: {get: (name: string) => loaders[name]}} as unknown as GQLContext
}

const placeholderStage = {
  meetingId: 'meeting1',
  teamId: 'team1',
  phaseType: 'discuss'
} as unknown as DiscussStageSource
const info = {} as GraphQLResolveInfo

const resolve = RetroDiscussStage.reflectionGroup
if (typeof resolve !== 'function') throw new Error('resolver must be a function')

test("a placeholder stage gets the first of its meeting's prompts", async () => {
  const group = await resolve(placeholderStage, {}, buildContext([{id: 'meetingPrompt'}]), info)
  expect(group).toMatchObject({promptId: 'meetingPrompt', title: 'Unknown'})
})

test('a placeholder stage of a meeting with no prompts from its time gets a default retro prompt instead of failing', async () => {
  const group = await resolve(placeholderStage, {}, buildContext([]), info)
  expect(group).toMatchObject({
    id: 'meeting1:dummyGroup',
    meetingId: 'meeting1',
    promptId: 'workingPrompt',
    title: 'Unknown'
  })
})
