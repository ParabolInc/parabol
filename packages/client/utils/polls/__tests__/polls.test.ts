import formatPollResults from '../formatPollResults'
import getNextPollVote from '../getNextPollVote'
import getPollCardActions, {type PollCardState} from '../getPollCardActions'
import getPollClosedNote from '../getPollClosedNote'
import getPollDraftChoices from '../getPollDraftChoices'
import getPollDraftError, {type PollDraftValues} from '../getPollDraftError'
import getPollDraftSummary from '../getPollDraftSummary'
import getPollKindLabel from '../getPollKindLabel'
import getPollScaleAverage from '../getPollScaleAverage'
import getPollTaskChoices from '../getPollTaskChoices'
import getPollWinnerIds from '../getPollWinnerIds'
import isScalePoll from '../isScalePoll'
import mergePollSuggestion from '../mergePollSuggestion'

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
  test('is true for consecutive numbers starting at 0 or 1', () => {
    expect(isScalePoll(['1', '2', '3', '4', '5'])).toBe(true)
    expect(isScalePoll(['0', '1', '2', '3', '4'])).toBe(true)
    expect(isScalePoll(['1', '2', '3'])).toBe(true)
    expect(isScalePoll(['1', '2'])).toBe(true)
  })

  test('is false for numbers that are not a small scale', () => {
    expect(isScalePoll(['2024', '2025'])).toBe(false)
    expect(isScalePoll(['0', '10'])).toBe(false)
    expect(isScalePoll(['2', '3', '4'])).toBe(false)
    expect(isScalePoll(['1', '3', '5'])).toBe(false)
    expect(isScalePoll(['5', '4', '3', '2', '1'])).toBe(false)
    expect(isScalePoll(['01', '02'])).toBe(false)
    expect(isScalePoll(['12345678901234567890', '12345678901234567891'])).toBe(false)
  })

  test('is false past 10', () => {
    expect(isScalePoll(['6', '7', '8', '9', '10', '11'])).toBe(false)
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

describe('getPollKindLabel', () => {
  test('names a pick-one and a pick-any poll', () => {
    expect(getPollKindLabel(['Yes', 'No'], false)).toBe('Pick one')
    expect(getPollKindLabel(['Yes', 'No'], true)).toBe('Pick any')
  })

  test('names a numeric poll by its range', () => {
    expect(getPollKindLabel(['1', '2', '3', '4', '5'], false)).toBe('1 to 5')
  })

  test('names a poll of years like any other list', () => {
    expect(getPollKindLabel(['2024', '2025'], false)).toBe('Pick one')
  })
})

describe('getPollClosedNote', () => {
  test('says who closed the poll', () => {
    expect(getPollClosedNote({id: 'dana', preferredName: 'Dana'}, 'dana')).toBe('Closed by you')
    expect(getPollClosedNote({id: 'sam', preferredName: 'Sam'}, 'dana')).toBe('Closed by Sam')
  })

  test('says the meeting closed a poll nobody closed', () => {
    expect(getPollClosedNote(null, 'dana')).toBe('Closed when the meeting ended')
  })
})

describe('getPollDraftError', () => {
  const validDraft: PollDraftValues = {
    title: 'Where should we eat?',
    options: ['Tacos', 'Pizza', ''],
    allowMultiple: false,
    isAnonymous: false,
    hideResults: false
  }

  test('accepts a draft with a question and two choices, ignoring the blank row', () => {
    expect(getPollDraftError(validDraft)).toBeNull()
  })

  test('asks for a question when the title is empty, blank or one character', () => {
    expect(getPollDraftError({...validDraft, title: ''})).toBe('Add a question')
    expect(getPollDraftError({...validDraft, title: '   '})).toBe('Add a question')
    expect(getPollDraftError({...validDraft, title: ' ? '})).toBe('Add a question')
  })

  test('refuses a question over the limit once trimmed', () => {
    const paddedTitle = ` ${'a'.repeat(100)} `
    expect(getPollDraftError({...validDraft, title: paddedTitle})).toBeNull()
    expect(getPollDraftError({...validDraft, title: 'a'.repeat(101)})).toBe(
      'Keep the question to 100 characters or fewer'
    )
  })

  test('asks for at least two choices, not counting blank rows', () => {
    expect(getPollDraftError({...validDraft, options: ['Tacos', '', '']})).toBe(
      'Add at least 2 choices'
    )
    expect(getPollDraftError({...validDraft, options: ['Tacos', '   ']})).toBe(
      'Add at least 2 choices'
    )
    expect(getPollDraftError({...validDraft, options: []})).toBe('Add at least 2 choices')
  })

  test('refuses more than six choices', () => {
    const sixChoices = ['a', 'b', 'c', 'd', 'e', 'f']
    expect(getPollDraftError({...validDraft, options: sixChoices})).toBeNull()
    expect(getPollDraftError({...validDraft, options: [...sixChoices, 'g']})).toBe(
      'Use 6 choices or fewer'
    )
  })

  test('refuses a choice over the limit once trimmed', () => {
    const paddedChoice = ` ${'a'.repeat(80)} `
    expect(getPollDraftError({...validDraft, options: [paddedChoice, 'b']})).toBeNull()
    expect(getPollDraftError({...validDraft, options: ['a'.repeat(81), 'b']})).toBe(
      'Keep each choice to 80 characters or fewer'
    )
  })

  test('refuses duplicate choices, ignoring spaces and letter case like the server', () => {
    const message = 'Each choice must be different'
    expect(getPollDraftError({...validDraft, options: ['Tacos', 'Tacos']})).toBe(message)
    expect(getPollDraftError({...validDraft, options: ['Tacos', ' tacos ']})).toBe(message)
    expect(getPollDraftError({...validDraft, options: ['Tacos', '', 'TACOS']})).toBe(message)
  })

  test('does not treat several blank rows as duplicates', () => {
    expect(getPollDraftError({...validDraft, options: ['Tacos', 'Pizza', '', ' ', '']})).toBeNull()
  })

  test('does not look at the settings', () => {
    const draftWithSettings = {
      ...validDraft,
      allowMultiple: true,
      isAnonymous: true,
      hideResults: true
    }
    expect(getPollDraftError(draftWithSettings)).toBeNull()
  })
})

describe('getPollDraftChoices', () => {
  test('trims each choice and drops blank rows, keeping the order', () => {
    expect(getPollDraftChoices([' Tacos ', '', 'Pizza', '   ', '\tSushi\n'])).toEqual([
      'Tacos',
      'Pizza',
      'Sushi'
    ])
  })

  test('returns nothing for a draft of blank rows', () => {
    expect(getPollDraftChoices(['', ' ', '\n'])).toEqual([])
  })

  test('sends the choices the draft check counted', () => {
    const options = ['Yes', '  ', 'No', '']
    const draft = {
      title: 'Ship it?',
      options,
      allowMultiple: false,
      isAnonymous: false,
      hideResults: false
    }
    expect(getPollDraftError(draft)).toBeNull()
    expect(getPollDraftChoices(options)).toEqual(['Yes', 'No'])
  })
})

describe('getPollDraftSummary', () => {
  const draft: PollDraftValues = {
    title: '',
    options: ['', ''],
    allowMultiple: false,
    isAnonymous: false,
    hideResults: false
  }

  test('reads pick one with names shown by default', () => {
    expect(getPollDraftSummary(draft)).toBe('Pick one · Names shown')
  })

  test('reflects pick any and hidden results', () => {
    expect(getPollDraftSummary({...draft, allowMultiple: true, hideResults: true})).toBe(
      'Pick any · Names shown · Results at close'
    )
  })

  test('says an anonymous poll shows results at close', () => {
    expect(getPollDraftSummary({...draft, isAnonymous: true})).toBe(
      'Pick one · Anonymous · Results at close'
    )
  })
})

describe('getPollCardActions', () => {
  const authorOfFreshPoll: PollCardState = {
    isAuthor: true,
    isFacilitator: false,
    hasVotes: false,
    hasReplies: false,
    isClosed: false,
    isMeetingEnded: false,
    canOpenDraft: true
  }

  test('the author of an open poll with no votes or replies can edit, close and delete it', () => {
    expect(getPollCardActions(authorOfFreshPoll)).toEqual({
      canEdit: true,
      canClose: true,
      canDelete: true
    })
  })

  test('a vote, a reply, or a hidden Poll tab takes Edit away', () => {
    expect(getPollCardActions({...authorOfFreshPoll, hasVotes: true}).canEdit).toBe(false)
    expect(getPollCardActions({...authorOfFreshPoll, hasReplies: true}).canEdit).toBe(false)
    expect(getPollCardActions({...authorOfFreshPoll, canOpenDraft: false}).canEdit).toBe(false)
  })

  test('the facilitator can close and delete but not edit someone else’s poll', () => {
    const facilitatorView = {...authorOfFreshPoll, isAuthor: false, isFacilitator: true}
    expect(getPollCardActions(facilitatorView)).toEqual({
      canEdit: false,
      canClose: true,
      canDelete: true
    })
  })

  test('a closed poll or an ended meeting can only be deleted', () => {
    const closedActions = {canEdit: false, canClose: false, canDelete: true}
    expect(getPollCardActions({...authorOfFreshPoll, isClosed: true})).toEqual(closedActions)
    expect(getPollCardActions({...authorOfFreshPoll, isMeetingEnded: true})).toEqual(closedActions)
  })

  test('a plain member gets none of these', () => {
    expect(getPollCardActions({...authorOfFreshPoll, isAuthor: false})).toEqual({
      canEdit: false,
      canClose: false,
      canDelete: false
    })
  })
})

describe('getPollTaskChoices', () => {
  const closedPoll = {
    isClosed: true,
    options: [
      {id: 'a', title: 'Pin the runner image', voteCount: 3},
      {id: 'b', title: 'Add retries', voteCount: 1}
    ],
    taskTitles: []
  }

  test('offers the winning choice of a closed poll', () => {
    expect(getPollTaskChoices(closedPoll)).toEqual([{id: 'a', title: 'Pin the runner image'}])
  })

  test('offers every choice in a 2-way tie', () => {
    const tiedOptions = [
      {id: 'a', title: 'Pin the runner image', voteCount: 2},
      {id: 'b', title: 'Add retries', voteCount: 2},
      {id: 'c', title: 'Do nothing', voteCount: 1}
    ]
    expect(getPollTaskChoices({...closedPoll, options: tiedOptions})).toEqual([
      {id: 'a', title: 'Pin the runner image'},
      {id: 'b', title: 'Add retries'}
    ])
  })

  test('offers nothing on an open poll', () => {
    expect(getPollTaskChoices({...closedPoll, isClosed: false})).toEqual([])
  })

  test('offers nothing when no one voted', () => {
    const emptyOptions = closedPoll.options.map((option) => ({...option, voteCount: 0}))
    expect(getPollTaskChoices({...closedPoll, options: emptyOptions})).toEqual([])
  })

  test('offers nothing on a 1-to-5 poll', () => {
    const scaleOptions = ['1', '2', '3', '4', '5'].map((title, idx) => ({
      id: title,
      title,
      voteCount: idx
    }))
    expect(getPollTaskChoices({...closedPoll, options: scaleOptions})).toEqual([])
  })

  test('offers nothing once a winning choice is a task', () => {
    expect(getPollTaskChoices({...closedPoll, taskTitles: ['Pin the runner image']})).toEqual([])
    const tiedOptions = closedPoll.options.map((option) => ({...option, voteCount: 2}))
    expect(
      getPollTaskChoices({...closedPoll, options: tiedOptions, taskTitles: [' Add retries ']})
    ).toEqual([])
  })

  test('offers nothing once the winning task is archived or private', () => {
    expect(
      getPollTaskChoices({...closedPoll, taskTitles: ['Pin the runner image\n\n@archived']})
    ).toEqual([])
    expect(
      getPollTaskChoices({...closedPoll, taskTitles: ['Pin the runner image\n\n@private']})
    ).toEqual([])
  })

  test('still offers the winner when another task replies to the poll', () => {
    expect(getPollTaskChoices({...closedPoll, taskTitles: ['Add retries', 'Ask ops']})).toEqual([
      {id: 'a', title: 'Pin the runner image'}
    ])
  })
})

describe('getPollScaleAverage', () => {
  const scale = (counts: (number | null)[], start = 1) =>
    counts.map((voteCount, index) => ({title: String(index + start), voteCount}))

  test('is null for a poll with no votes', () => {
    expect(getPollScaleAverage(scale([0, 0, 0, 0, 0]), false)).toBeNull()
  })

  test('is null while counts are hidden', () => {
    expect(getPollScaleAverage(scale([null, null, null, null, null]), false)).toBeNull()
  })

  test('shows a single vote with one decimal', () => {
    expect(getPollScaleAverage(scale([0, 0, 0, 1, 0]), false)).toBe('4.0')
  })

  test('weights each number by its votes', () => {
    expect(getPollScaleAverage(scale([0, 1, 1, 2, 1]), false)).toBe('3.6')
    expect(getPollScaleAverage(scale([1, 0, 0, 0, 1]), false)).toBe('3.0')
  })

  test('rounds halves up', () => {
    expect(getPollScaleAverage(scale([0, 0, 11, 9, 0]), false)).toBe('3.5')
    expect(getPollScaleAverage(scale([0, 0, 3, 1, 0]), false)).toBe('3.3')
    expect(getPollScaleAverage(scale([1, 2, 0, 0, 0]), false)).toBe('1.7')
  })

  test('uses the numbers in the choice titles', () => {
    expect(getPollScaleAverage(scale([1, 0, 0, 0, 1], 0), false)).toBe('2.0')
  })

  test('is null on a pick-any poll, where one person can pick several numbers', () => {
    expect(getPollScaleAverage(scale([0, 1, 1, 2, 1]), true)).toBeNull()
  })

  test('is null when the choices are not a scale', () => {
    expect(
      getPollScaleAverage(
        [
          {title: '2024', voteCount: 1},
          {title: '2025', voteCount: 1}
        ],
        false
      )
    ).toBeNull()
  })
})

describe('mergePollSuggestion', () => {
  const blankDraft: PollDraftValues = {
    title: '',
    options: ['', ''],
    allowMultiple: true,
    isAnonymous: false,
    hideResults: false
  }
  const suggestion = {
    title: 'Which fix do we take into this sprint?',
    options: ['Pin the runner image', 'Retry flaky tests', 'Move the cache key']
  }

  test('fills an empty draft with the question and replaces the blank rows', () => {
    expect(mergePollSuggestion(blankDraft, suggestion)).toEqual({
      ...blankDraft,
      title: suggestion.title,
      options: suggestion.options
    })
  })

  test('replaces blank rows even when there are more of them than suggested choices', () => {
    const draft = {...blankDraft, options: ['', ' ', '', '']}
    expect(mergePollSuggestion(draft, suggestion).options).toEqual(suggestion.options)
  })

  test('keeps a typed question', () => {
    const draft = {...blankDraft, title: 'Our question'}
    expect(mergePollSuggestion(draft, suggestion).title).toBe('Our question')
  })

  test('treats a blank question as empty', () => {
    const draft = {...blankDraft, title: '   '}
    expect(mergePollSuggestion(draft, suggestion).title).toBe(suggestion.title)
  })

  test('fills the blank rows of a draft with a typed choice, then adds the rest', () => {
    const draft = {...blankDraft, title: 'Our question', options: ['Do nothing', '']}
    expect(mergePollSuggestion(draft, suggestion)).toEqual({
      ...draft,
      options: ['Do nothing', 'Pin the runner image', 'Retry flaky tests', 'Move the cache key']
    })
  })

  test('adds suggested choices after five typed ones only up to six rows', () => {
    const draft = {...blankDraft, options: ['a', 'b', 'c', 'd', 'e', '']}
    expect(mergePollSuggestion(draft, suggestion).options).toEqual([
      'a',
      'b',
      'c',
      'd',
      'e',
      'Pin the runner image'
    ])
  })

  test('leaves rows blank when the suggestion runs out', () => {
    const draft = {...blankDraft, options: ['', 'Do nothing', '', '', '']}
    expect(mergePollSuggestion(draft, suggestion).options).toEqual([
      'Pin the runner image',
      'Do nothing',
      'Retry flaky tests',
      'Move the cache key',
      ''
    ])
  })

  test('skips a suggested choice that repeats a typed one, ignoring case and spaces', () => {
    const draft = {...blankDraft, options: ['  pin THE runner image ', '', '']}
    expect(mergePollSuggestion(draft, suggestion).options).toEqual([
      '  pin THE runner image ',
      'Retry flaky tests',
      'Move the cache key'
    ])
  })

  test('skips suggested choices that repeat each other or are blank', () => {
    const repeats = {title: 'Q?', options: ['Yes', ' yes ', '', 'No']}
    expect(mergePollSuggestion(blankDraft, repeats).options).toEqual(['Yes', 'No'])
  })

  test('keeps at least two rows when the suggestion has fewer distinct choices', () => {
    const lone = {title: 'Q?', options: ['Yes', 'YES']}
    expect(mergePollSuggestion(blankDraft, lone).options).toEqual(['Yes', ''])
  })

  test('never goes past six choices', () => {
    const many = {title: 'Q?', options: ['1', '2', '3', '4', '5', '6', '7']}
    expect(mergePollSuggestion(blankDraft, many).options).toHaveLength(6)
    const fullDraft = {...blankDraft, options: ['a', 'b', 'c', 'd', 'e', 'f']}
    expect(mergePollSuggestion(fullDraft, many).options).toEqual(fullDraft.options)
  })

  test('adds suggested choices to a draft without blank rows', () => {
    const draft = {...blankDraft, title: 'Our question', options: ['a', 'b']}
    expect(mergePollSuggestion(draft, suggestion).options).toEqual([
      'a',
      'b',
      ...suggestion.options
    ])
  })

  test('trims suggested text and cuts it to the length limits', () => {
    const long = {title: ` ${'q'.repeat(120)} `, options: [` ${'c'.repeat(90)} `, 'Short']}
    const merged = mergePollSuggestion(blankDraft, long)
    expect(merged.title).toHaveLength(100)
    expect(merged.options).toEqual(['c'.repeat(80), 'Short'])
  })
})
