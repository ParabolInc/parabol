import fs from 'fs'
import {Kind, parse, type TypeNode} from 'graphql'
import path from 'path'

// the line is a deliberate act by a person, not a write: sendIcebreakerReaction writes nothing and
// counts, while pokerAnnounceDeckHover and updateDragLocation are pointer telemetry and do not
const MEETING_ACTIVITY_MUTATIONS = [
  'acceptSuggestedGroups',
  'addAgendaItem',
  'addComment',
  'addReactjiToReactable',
  'createPoll',
  'createReflection',
  'createTask',
  'deleteComment',
  'dragDiscussionTopic',
  'dragEstimatingTask',
  'dragTeamHealthResultStage',
  'endDraggingReflection',
  'flagReadyToAdvance',
  'generateSuggestedGroups',
  'navigateMeeting',
  'nextIcebreakerQuestion',
  'pokerResetDimension',
  'pokerRevealVotes',
  'removeAgendaItem',
  'removeReflection',
  'renameMeeting',
  'resetReflectionGroups',
  'resetRetroMeetingToGroupStage',
  'restoreIcebreakerRound',
  'revealTeamHealthVotes',
  'sendIcebreakerReaction',
  'setMeetingSettings',
  'setPhaseFocus',
  'setStageTimer',
  'setTaskEstimate',
  'setTeamHealthResponse',
  'setTeamHealthVote',
  'shareTeamPromptResponses',
  'ungroupReflection',
  'updateAgendaItem',
  'updateCommentContent',
  'updateFacilitatorRotation',
  'updateIcebreakerResponse',
  'updateMeetingSeries',
  'updateNewCheckInQuestion',
  'updatePokerScope',
  'updateRecurrenceSettings',
  'updateReflectionContent',
  'updateReflectionGroupTitle',
  'updateRetroMaxVotes',
  'upsertTeamPromptResponse',
  'voteForPokerStory',
  'voteForReflectionGroup'
]

const NOT_MEETING_ACTIVITY_MUTATIONS = [
  'addTranscriptionBot',
  'archiveTimelineEvent',
  'editCommenting',
  'editReflection',
  'endCheckIn',
  'endRetrospective',
  'endSprintPoker',
  'endTeamHealth',
  'endTeamPrompt',
  'generateInspirationItems',
  'inviteToTeam',
  'joinMeeting',
  'modifyCheckInQuestion',
  'pokerAnnounceDeckHover',
  'pushInvitation',
  'setMeetingMusic',
  'setPokerSpectate',
  'setTaskHighlight',
  'setTeamHealthSpectate',
  'shareTopic',
  'startCheckIn',
  'startDraggingReflection',
  'startMeetingSeriesNow',
  'startRetrospective',
  'startSprintPoker',
  'startTeamHealth',
  'startTeamPrompt',
  'updateDragLocation',
  'updateIntegrationDimensionField'
]

const TYPE_DEFS_DIR = path.resolve(__dirname, '../../typeDefs')
const RESOLVERS_DIR = path.resolve(__dirname, '..')
const MEETING_ARGUMENTS = ['meetingId', 'discussionId']

const namedType = (type: TypeNode): string =>
  type.kind === Kind.NAMED_TYPE ? type.name.value : namedType(type.type)

const readMutationFields = () => {
  const definitions = fs
    .readdirSync(TYPE_DEFS_DIR)
    .filter((file) => file.endsWith('.graphql'))
    .flatMap((file) => parse(fs.readFileSync(path.join(TYPE_DEFS_DIR, file), 'utf8')).definitions)
  const inputFields = new Map<string, string[]>()
  for (const definition of definitions) {
    if (definition.kind === Kind.INPUT_OBJECT_TYPE_DEFINITION) {
      inputFields.set(
        definition.name.value,
        (definition.fields ?? []).map((field) => field.name.value)
      )
    }
  }
  const mutationType = definitions.find(
    (definition) =>
      definition.kind === Kind.OBJECT_TYPE_DEFINITION && definition.name.value === 'Mutation'
  )
  if (mutationType?.kind !== Kind.OBJECT_TYPE_DEFINITION) throw new Error('Mutation type not found')
  return (mutationType.fields ?? []).map((field) => {
    const hasMeetingsWriteScope = (field.directives ?? []).some(
      (directive) =>
        directive.name.value === 'scope' &&
        (directive.arguments ?? []).some(
          (argument) =>
            argument.name.value === 'name' &&
            argument.value.kind === Kind.ENUM &&
            argument.value.value === 'MEETINGS_WRITE'
        )
    )
    const takesMeeting = (field.arguments ?? []).some(
      (argument) =>
        MEETING_ARGUMENTS.includes(argument.name.value) ||
        (inputFields.get(namedType(argument.type)) ?? []).some((name) =>
          MEETING_ARGUMENTS.includes(name)
        )
    )
    return {name: field.name.value, isMeetingScoped: hasMeetingsWriteScope || takesMeeting}
  })
}

const mutationFields = readMutationFields()
const mutationNames = mutationFields.map(({name}) => name)
const meetingScopedMutations = mutationFields.filter(({isMeetingScoped}) => isMeetingScoped)
const classifiedMutations = [...MEETING_ACTIVITY_MUTATIONS, ...NOT_MEETING_ACTIVITY_MUTATIONS]

const readResolverSource = (mutationName: string) =>
  fs.readFileSync(path.join(RESOLVERS_DIR, `${mutationName}.ts`), 'utf8')

describe('meeting activity classification', () => {
  it('finds the meeting-scoped mutations in the schema', () => {
    expect(meetingScopedMutations.map(({name}) => name)).toEqual(
      expect.arrayContaining(['createReflection', 'joinMeeting', 'endRetrospective', 'addComment'])
    )
  })

  it('classifies every meeting-scoped mutation as activity or not', () => {
    const unclassified = meetingScopedMutations
      .map(({name}) => name)
      .filter((name) => !classifiedMutations.includes(name))
    expect(unclassified).toEqual([])
  })

  it('lists no mutation twice', () => {
    const repeated = classifiedMutations.filter(
      (name, index) => classifiedMutations.indexOf(name) !== index
    )
    expect(repeated).toEqual([])
  })

  it('lists only mutations that exist', () => {
    const unknown = classifiedMutations.filter((name) => !mutationNames.includes(name))
    expect(unknown).toEqual([])
  })

  test.each(MEETING_ACTIVITY_MUTATIONS)('%s records activity on its meeting', (mutationName) => {
    const activityCall =
      mutationName === 'updateMeetingSeries' ? 'applySeriesRecurrence(' : 'touchMeetingActivity('
    expect(readResolverSource(mutationName)).toContain(activityCall)
  })

  test.each(NOT_MEETING_ACTIVITY_MUTATIONS)(
    '%s does not record activity on its meeting',
    (mutationName) => {
      expect(readResolverSource(mutationName)).not.toContain('touchMeetingActivity')
    }
  )
})
