import {generateText} from '@tiptap/core'
import {GraphQLError} from 'graphql'
import {serverTipTapExtensions} from 'parabol-client/shared/tiptap/serverTipTapExtensions'
import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import {getSimpleGroupTitle} from 'parabol-client/utils/getSimpleGroupTitle'
import isPhaseComplete from 'parabol-client/utils/meetings/isPhaseComplete'
import unlockAllStagesForPhase from 'parabol-client/utils/unlockAllStagesForPhase'
import ReflectionGroup from '../../../database/types/ReflectionGroup'
import generateUID from '../../../generateUID'
import getKysely from '../../../postgres/getKysely'
import {getUserId} from '../../../utils/authorization'
import {convertToTipTap} from '../../../utils/convertToTipTap'
import publish from '../../../utils/publish'
import {embedRetroReflection} from '../../mutations/helpers/embedRetroReflection'
import touchMeetingActivity from '../../mutations/helpers/touchMeetingActivity'
import updateGroupTitle from '../../mutations/helpers/updateGroupTitle'
import type {MutationResolvers} from '../resolverTypes'

const createReflection: MutationResolvers['createReflection'] = async (
  _source,
  {input},
  {authToken, dataLoader, socketId: mutatorId}
) => {
  const pg = getKysely()
  const operationId = dataLoader.share()
  const subOptions = {operationId, mutatorId}
  const {content, sortOrder, meetingId, promptId} = input
  // AUTH
  const viewerId = getUserId(authToken)
  const [meetingPrompts, meeting] = await Promise.all([
    dataLoader.get('templatePromptsByMeetingId').load(meetingId),
    dataLoader.get('newMeetings').load(meetingId)
  ])
  if (!meeting) {
    throw new GraphQLError('Meeting not found', {extensions: {code: 'NOT_FOUND'}})
  }
  if (!meetingPrompts.some(({id}) => id === promptId)) {
    throw new GraphQLError('Prompt is not part of this meeting', {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  const {endedAt, phases, teamId} = meeting
  if (endedAt) {
    throw new GraphQLError('Meeting already ended', {extensions: {code: 'CONFLICT'}})
  }
  if (isPhaseComplete('group', phases)) {
    throw new GraphQLError('Meeting phase already completed', {extensions: {code: 'CONFLICT'}})
  }

  // VALIDATION
  if (content && content.length > 2000) {
    throw new GraphQLError('Reflection content is too long', {extensions: {code: 'BAD_USER_INPUT'}})
  }

  const normalizedContent = convertToTipTap(content)

  // RESOLUTION
  const plaintextContent = generateText(normalizedContent, serverTipTapExtensions)

  const reflectionGroupId = generateUID()

  const reflection = {
    id: generateUID(),
    creatorId: viewerId,
    content: JSON.stringify(normalizedContent),
    plaintextContent,
    meetingId,
    promptId,
    reflectionGroupId
  }

  const smartTitle = getSimpleGroupTitle([reflection])
  const reflectionGroup = new ReflectionGroup({
    id: reflectionGroupId,
    smartTitle,
    title: smartTitle,
    meetingId,
    promptId,
    sortOrder
  })

  // Upgrade the simple title to an AI-generated one. Don't await to keep things snappy
  updateGroupTitle({
    reflections: [reflection],
    reflectionGroupId,
    meetingId,
    teamId,
    dataLoader
  }).catch((e) => {
    console.error('Error generating AI title for new reflection:', e)
  })
  embedRetroReflection(reflection.id, meetingId, teamId, new Date()).catch(console.error)

  await pg
    .with('Group', (qc) => qc.insertInto('RetroReflectionGroup').values(reflectionGroup))
    .insertInto('RetroReflection')
    .values(reflection)
    .execute()

  const groupPhase = phases.find((phase) => phase.phaseType === 'group')!
  const {stages} = groupPhase
  const [groupStage] = stages

  let unlockedStageIds
  if (!groupStage?.isNavigableByFacilitator) {
    unlockedStageIds = unlockAllStagesForPhase(phases, 'group', true)
    await pg
      .updateTable('NewMeeting')
      .set({phases: JSON.stringify(phases)})
      .where('id', '=', meetingId)
      .execute()
    dataLoader.clearAll('newMeetings')
  }
  await touchMeetingActivity(dataLoader, meetingId)

  const data = {
    meetingId,
    reflectionId: reflection.id,
    reflectionGroupId,
    unlockedStageIds
  }
  publish(SubscriptionChannel.MEETING, meetingId, 'CreateReflectionPayload', data, subOptions)

  return data
}

export default createReflection
