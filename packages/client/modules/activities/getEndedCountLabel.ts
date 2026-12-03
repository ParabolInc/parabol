import plural from '~/utils/plural'

const getEndedCountLabel = (endedCount: number, totalCount: number, noun: string) => {
  const countedNoun = `${totalCount} ${plural(totalCount, noun)}`
  if (endedCount === 0) return `Couldn’t end ${countedNoun}`
  if (endedCount === totalCount) return `Ended ${countedNoun}`
  return `Ended ${endedCount} of ${countedNoun}`
}

export default getEndedCountLabel
