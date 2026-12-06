interface DiscussionStage {
  readonly reflectionGroup?: {readonly title?: string | null} | null
}

const getDiscussionTopicLabel = (stage: DiscussionStage | null | undefined) => {
  const title = stage?.reflectionGroup?.title
  return title ? `Topic · ${title}` : 'Discussion'
}

export default getDiscussionTopicLabel
