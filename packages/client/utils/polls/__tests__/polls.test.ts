import formatPollResults from '../formatPollResults'
import getNextPollVote from '../getNextPollVote'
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
      formatPollResults('Which fix?', [
        {title: 'Pin the runner image', voteCount: 4},
        {title: 'Retry flaky tests', voteCount: 1}
      ])
    ).toBe('Which fix?\nPin the runner image: 4 votes (80%)\nRetry flaky tests: 1 vote (20%)')
  })

  test('rounds each share on its own', () => {
    expect(
      formatPollResults('Lunch?', [
        {title: 'Pizza', voteCount: 1},
        {title: 'Tacos', voteCount: 1},
        {title: 'Soup', voteCount: 1}
      ])
    ).toBe('Lunch?\nPizza: 1 vote (33%)\nTacos: 1 vote (33%)\nSoup: 1 vote (33%)')
  })

  test('shows 0% when no one has voted', () => {
    expect(
      formatPollResults('Ship it?', [
        {title: 'Yes', voteCount: 0},
        {title: 'No', voteCount: 0}
      ])
    ).toBe('Ship it?\nYes: 0 votes (0%)\nNo: 0 votes (0%)')
  })

  test('lists only the choice titles while results are hidden', () => {
    expect(
      formatPollResults('Ship it?', [
        {title: 'Yes', voteCount: null},
        {title: 'No', voteCount: null}
      ])
    ).toBe('Ship it?\nYes\nNo')
  })
})
