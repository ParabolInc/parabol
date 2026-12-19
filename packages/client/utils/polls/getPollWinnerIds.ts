const getPollWinnerIds = (options: readonly {id: string; voteCount: number | null}[]): string[] => {
  const topVoteCount = Math.max(0, ...options.map(({voteCount}) => voteCount ?? 0))
  if (topVoteCount === 0) return []
  return options.filter(({voteCount}) => voteCount === topVoteCount).map(({id}) => id)
}

export default getPollWinnerIds
