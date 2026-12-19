import plural from '../plural'

const formatPollResults = (
  title: string,
  options: readonly {title: string; voteCount: number | null}[]
): string => {
  const totalVotes = options.reduce((sum, {voteCount}) => sum + (voteCount ?? 0), 0)
  const lines = options.map(({title: optionTitle, voteCount}) => {
    if (voteCount === null) return optionTitle
    const percent = totalVotes === 0 ? 0 : Math.round((voteCount / totalVotes) * 100)
    return `${optionTitle}: ${voteCount} ${plural(voteCount, 'vote')} (${percent}%)`
  })
  return [title, ...lines].join('\n')
}

export default formatPollResults
