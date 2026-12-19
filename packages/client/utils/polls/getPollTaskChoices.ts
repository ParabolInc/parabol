import getPollWinnerIds from './getPollWinnerIds'
import isScalePoll from './isScalePoll'

interface PollTaskState {
  isClosed: boolean
  options: readonly {id: string; title: string; voteCount: number | null}[]
  taskTitles: readonly string[]
}

const getFirstLine = (text: string) => {
  const [firstLine = ''] = text.trim().split('\n')
  return firstLine.trim()
}

const getPollTaskChoices = ({isClosed, options, taskTitles}: PollTaskState) => {
  if (!isClosed || isScalePoll(options.map(({title}) => title))) return []
  const winnerIds = getPollWinnerIds(options)
  const winningChoices = options
    .filter(({id}) => winnerIds.includes(id))
    .map(({id, title}) => ({id, title}))
  const existingTaskTitles = new Set(taskTitles.map(getFirstLine))
  const hasWinnerTask = winningChoices.some(({title}) =>
    existingTaskTitles.has(getFirstLine(title))
  )
  return hasWinnerTask ? [] : winningChoices
}

export default getPollTaskChoices
