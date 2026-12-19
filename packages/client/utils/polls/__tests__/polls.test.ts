import formatPollResults from '../formatPollResults'
import getNextPollVote from '../getNextPollVote'
import getPollKindLabel from '../getPollKindLabel'
import getPollStatusNote from '../getPollStatusNote'
import getPollWinnerIds from '../getPollWinnerIds'
import isScalePoll from '../isScalePoll'

describe('getNextPollVote', () => {
  test('picking a choice on a pick-one poll replaces the vote', () => {
    expect(getNextPollVote([], 'a', false)).toEqual(['a'])
    expect(getNextPollVote(['a'], 'b', false)).toEqual(['b'])
  })

  test('picking the chosen choice on a pick-one poll clears the vote', () => {
    expect(getNextPollVote(['a'], 'a', false)).toEqual([])
  })

  test('picking a choice on a pick-any poll adds it', () => {
    expect(getNextPollVote([], 'a', true)).toEqual(['a'])
    expect(getNextPollVote(['a'], 'b', true)).toEqual(['a', 'b'])
  })

  test('picking a chosen choice on a pick-any poll removes it', () => {
    expect(getNextPollVote(['a', 'b', 'c'], 'b', true)).toEqual(['a', 'c'])
    expect(getNextPollVote(['a'], 'a', true)).toEqual([])
  })

  test('does not change the current votes', () => {
    const currentIds = ['a', 'b']
    getNextPollVote(currentIds, 'c', true)
    getNextPollVote(currentIds, 'a', true)
    expect(currentIds).toEqual(['a', 'b'])
  })
})

describe('getPollWinnerIds', () => {
  test('returns the choice with the most votes', () => {
    expect(
      getPollWinnerIds([
        {id: 'a', voteCount: 1},
        {id: 'b', voteCount: 3},
        {id: 'c', voteCount: 2}
      ])
    ).toEqual(['b'])
  })

  test('returns every choice tied for the most votes', () => {
    expect(
      getPollWinnerIds([
        {id: 'a', voteCount: 2},
        {id: 'b', voteCount: 2},
        {id: 'c', voteCount: 1}
      ])
    ).toEqual(['a', 'b'])
  })

  test('returns nothing when every count is hidden', () => {
    expect(
      getPollWinnerIds([
        {id: 'a', voteCount: null},
        {id: 'b', voteCount: null}
      ])
    ).toEqual([])
  })

  test('returns nothing when no one has voted', () => {
    expect(
      getPollWinnerIds([
        {id: 'a', voteCount: 0},
        {id: 'b', voteCount: null}
      ])
    ).toEqual([])
    expect(getPollWinnerIds([])).toEqual([])
  })
})

describe('isScalePoll', () => {
  test('is true when every choice is a number', () => {
    expect(isScalePoll(['1', '2', '3', '4', '5'])).toBe(true)
    expect(isScalePoll(['0', '10'])).toBe(true)
  })

  test('is false when any choice has other text', () => {
    expect(isScalePoll(['Yes', 'No'])).toBe(false)
    expect(isScalePoll(['1', '2', 'three'])).toBe(false)
    expect(isScalePoll(['1', '2.5'])).toBe(false)
    expect(isScalePoll(['-1', '1'])).toBe(false)
    expect(isScalePoll(['1', ''])).toBe(false)
  })

  test('is false with fewer than two choices', () => {
    expect(isScalePoll([])).toBe(false)
    expect(isScalePoll(['5'])).toBe(false)
  })
})

describe('formatPollResults', () => {
  test('lists each choice with its votes and share of the vote', () => {
    expect(
      formatPollResults(
        'Which fix?',
        [
          {title: 'Pin the runner image', voteCount: 4},
          {title: 'Retry flaky tests', voteCount: 1}
        ],
        5
      )
    ).toBe('Which fix?\nPin the runner image: 4 votes (80%)\nRetry flaky tests: 1 vote (20%)')
  })

  test('rounds each share on its own', () => {
    expect(
      formatPollResults(
        'Lunch?',
        [
          {title: 'Pizza', voteCount: 1},
          {title: 'Tacos', voteCount: 1},
          {title: 'Soup', voteCount: 1}
        ],
        3
      )
    ).toBe('Lunch?\nPizza: 1 vote (33%)\nTacos: 1 vote (33%)\nSoup: 1 vote (33%)')
  })

  test('shows 0% when no one has voted', () => {
    expect(
      formatPollResults(
        'Ship it?',
        [
          {title: 'Yes', voteCount: 0},
          {title: 'No', voteCount: 0}
        ],
        0
      )
    ).toBe('Ship it?\nYes: 0 votes (0%)\nNo: 0 votes (0%)')
  })

  test('lists only the choice titles while results are hidden', () => {
    expect(
      formatPollResults(
        'Ship it?',
        [
          {title: 'Yes', voteCount: null},
          {title: 'No', voteCount: null}
        ],
        2
      )
    ).toBe('Ship it?\nYes\nNo')
  })

  test('counts a share of the voters when they can pick several choices', () => {
    expect(
      formatPollResults(
        'Which days?',
        [
          {title: 'Monday', voteCount: 4},
          {title: 'Tuesday', voteCount: 2}
        ],
        4
      )
    ).toBe('Which days?\nMonday: 4 votes (100%)\nTuesday: 2 votes (50%)')
  })
})

describe('getPollKindLabel', () => {
  test('names a pick-one and a pick-any poll', () => {
    expect(getPollKindLabel(['Yes', 'No'], false)).toBe('Pick one')
    expect(getPollKindLabel(['Yes', 'No'], true)).toBe('Pick any')
  })

  test('names a numeric poll by its range', () => {
    expect(getPollKindLabel(['1', '2', '3', '4', '5'], false)).toBe('1 to 5')
  })
})

describe('getPollStatusNote', () => {
  const openPoll = {
    isClosed: false,
    closedByName: null,
    isClosedByViewer: false,
    isViewerAuthor: false,
    areResultsHeldUntilClose: false,
    allowMultiple: false,
    hasViewerVoted: false
  }

  test('asks for a vote before the viewer has voted', () => {
    expect(getPollStatusNote(openPoll)).toBe('Vote to see results')
  })

  test('explains changing a vote once the viewer has voted', () => {
    expect(getPollStatusNote({...openPoll, hasViewerVoted: true})).toBe(
      'Pick another to change your vote'
    )
  })

  test('tells a pick-any voter they can pick several', () => {
    expect(getPollStatusNote({...openPoll, allowMultiple: true})).toBe('Pick as many as you like')
  })

  test('says when held results show', () => {
    const heldPoll = {...openPoll, areResultsHeldUntilClose: true, hasViewerVoted: true}
    expect(getPollStatusNote(heldPoll)).toBe('Results show when the poll closes')
    expect(getPollStatusNote({...heldPoll, isViewerAuthor: true})).toBe(
      'Results show when you close it'
    )
  })

  test('says who closed the poll', () => {
    const closedPoll = {...openPoll, isClosed: true}
    expect(getPollStatusNote({...closedPoll, isClosedByViewer: true, closedByName: 'Dana'})).toBe(
      'Closed by you'
    )
    expect(getPollStatusNote({...closedPoll, closedByName: 'Sam'})).toBe('Closed by Sam')
    expect(getPollStatusNote(closedPoll)).toBe('Closed when the meeting ended')
  })
})
