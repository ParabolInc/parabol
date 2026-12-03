import type {fromStageIdToUrl_meeting$key} from '~/__generated__/fromStageIdToUrl_meeting.graphql'
import fromStageIdToUrl from './fromStageIdToUrl'

interface MentionedStage {
  readonly __typename: string
  readonly id: string
}

const getMentionedDiscussionHref = (
  meetingId: string,
  meetingRef: fromStageIdToUrl_meeting$key,
  stage: MentionedStage | null | undefined
) => {
  if (!stage) return `/meet/${meetingId}`
  const directUrl = fromStageIdToUrl(stage.id, meetingRef)
  return stage.__typename === 'TeamPromptResponseStage'
    ? `${directUrl}?stageId=${encodeURIComponent(stage.id)}`
    : directUrl
}

export default getMentionedDiscussionHref
