import {getSharedResponses} from '../../../components/TeamPrompt/structured/teamPromptStages'

interface ResponseStageInput {
  readonly teamMember: {readonly userId: string}
  readonly responses: ReadonlyArray<{
    readonly id: string
    readonly sharedAt?: string | null
    readonly updatedAt: string
  }>
}

const getResponseStage = <S extends ResponseStageInput>(
  stages: readonly S[],
  userId: string,
  mentionedResponseId: string | null
) => {
  const stage = stages.find(({teamMember}) => teamMember.userId === userId) ?? null
  const sharedResponses = stage ? getSharedResponses(stage.responses) : []
  const isShared =
    mentionedResponseId === null
      ? sharedResponses.length > 0
      : sharedResponses.some(({id}) => id === mentionedResponseId)
  return {stage, isShared}
}

export default getResponseStage
