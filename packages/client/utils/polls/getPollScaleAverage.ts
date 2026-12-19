import isScalePoll from './isScalePoll'

const getPollScaleAverage = (
  options: readonly {title: string; voteCount: number | null}[],
  allowMultiple: boolean
): string | null => {
  if (allowMultiple || !isScalePoll(options.map(({title}) => title))) return null
  if (options.some(({voteCount}) => voteCount === null)) return null
  const totalVotes = options.reduce((sum, {voteCount}) => sum + (voteCount ?? 0), 0)
  if (totalVotes === 0) return null
  const weightedSum = options.reduce(
    (sum, {title, voteCount}) => sum + Number(title) * (voteCount ?? 0),
    0
  )
  const averageTenths = Math.round((weightedSum * 10) / totalVotes)
  return `${Math.floor(averageTenths / 10)}.${averageTenths % 10}`
}

export default getPollScaleAverage
