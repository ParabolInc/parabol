import plural from '../../utils/plural'

const getInboxResultsLabel = (count: number, query: string) =>
  `${count} ${plural(count, 'result')} for “${query}”`

export default getInboxResultsLabel
