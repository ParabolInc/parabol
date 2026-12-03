import plural from '~/utils/plural'
import getEndedCountLabel from './getEndedCountLabel'
import type {IdleEndResult} from './idleEndRun'

export interface IdleEndedBannerCopy {
  title: string
  body: string
}

const getStillPickedSentence = (failedCount: number) =>
  `${plural(failedCount, 'It is', 'They are')} still picked in the review, so you can try again.`

const getBody = ({endedMeetings, failedMeetings}: IdleEndResult) => {
  const endedCount = endedMeetings.length
  const [firstFailedMeeting] = failedMeetings
  if (!firstFailedMeeting) {
    return `${plural(endedCount, 'Its summary is', 'Their summaries are')} in History.`
  }
  const failedCount = failedMeetings.length
  if (endedCount === 0) {
    return failedCount === 1
      ? `${firstFailedMeeting.name} is still picked in the review, so you can try again.`
      : getStillPickedSentence(failedCount)
  }
  const failedSentence =
    failedCount === 1
      ? `${firstFailedMeeting.name} could not be ended.`
      : `${failedCount} meetings could not be ended.`
  return `${failedSentence} ${getStillPickedSentence(failedCount)} The other ${plural(endedCount, 'summary is', 'summaries are')} in History.`
}

const getIdleEndedBannerCopy = (idleEndResult: IdleEndResult): IdleEndedBannerCopy => {
  const {endedMeetings, failedMeetings} = idleEndResult
  return {
    title: getEndedCountLabel(
      endedMeetings.length,
      endedMeetings.length + failedMeetings.length,
      'meeting'
    ),
    body: getBody(idleEndResult)
  }
}

export default getIdleEndedBannerCopy
