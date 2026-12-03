import ms from 'ms'

export const TRANSCRIPT_IDLE_LIMIT = ms('7d')

const isTranscriptLookupSkipped = ({
  lastActivityAt,
  endedAt,
  isSeriesEnd
}: {
  lastActivityAt: Date
  endedAt: Date
  isSeriesEnd: boolean
}) => !isSeriesEnd && endedAt.getTime() - lastActivityAt.getTime() > TRANSCRIPT_IDLE_LIMIT

export default isTranscriptLookupSkipped
