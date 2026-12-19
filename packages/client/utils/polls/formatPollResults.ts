import plural from '../plural'

const formatPollResults = (
  title: string,
  options: readonly {title: string; voteCount: number | null}[],
  voterCount: number
): string => {
  const lines = options.map(({title: optionTitle, voteCount}) => {
    if (voteCount === null) return optionTitle
    const percent = voterCount === 0 ? 0 : Math.round((voteCount / voterCount) * 100)
    return `${optionTitle}: ${voteCount} ${plural(voteCount, 'vote')} (${percent}%)`
  })
  return [title, ...lines].join('\n')
}

export default formatPollResults
