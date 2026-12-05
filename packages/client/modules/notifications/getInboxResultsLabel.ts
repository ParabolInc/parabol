import plural from '../../utils/plural'

const getInboxResultsLabel = (count: number, query: string) => {
  const countLabel = `${count} ${plural(count, 'result')}`
  return query ? `${countLabel} for “${query}”` : countLabel
}

export default getInboxResultsLabel
