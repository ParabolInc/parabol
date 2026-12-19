import type {Poll} from '../../../../postgres/types'

const arePollResultsVisible = (poll: Poll, viewerHasVoted: boolean) =>
  !!poll.endedAt || (viewerHasVoted && !poll.hideResults && !poll.isAnonymous)

export default arePollResultsVisible
