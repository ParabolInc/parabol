import type {
  CheckInPhase,
  CheckInStage,
  NewMeetingPhase,
  ReflectPhase
} from '../../postgres/types/NewMeetingPhase'
import type {CheckInCard} from '../checkInDeck'
import {
  dealCheckInCard,
  getAnsweredCheckInQuestions,
  getCheckInHistory,
  toStoredCheckInQuestion
} from '../dealCheckInCard'

const deck: CheckInCard[] = [
  {id: 'q1', kind: 'question', text: 'First question?'},
  {id: 'q2', kind: 'question', text: 'Second question?'},
  {id: 'p1', kind: 'picture', text: 'Show us your week.'},
  {
    id: 's1',
    kind: 'spectrum',
    text: 'Where do you recharge?',
    spectrum: {
      picture: 'recharge',
      ends: [
        {label: 'Alone', description: 'A quiet room and time to yourself'},
        {label: 'With people', description: 'A full table and plenty of talk'}
      ]
    }
  }
]
const firstCandidate = () => 0
const lastCandidate = () => 0.999

test('deals only the kinds this server can show', () => {
  const card = dealCheckInCard({
    deck,
    kinds: ['question'],
    lastPlayedAt: new Map(),
    random: lastCandidate
  })
  expect(card?.id).toBe('q2')
})

test('skips cards the team has played while unplayed ones remain', () => {
  const card = dealCheckInCard({
    deck,
    kinds: ['question'],
    lastPlayedAt: new Map([['q1', 100]]),
    random: firstCandidate
  })
  expect(card?.id).toBe('q2')
})

test('never deals a card swapped away in this meeting', () => {
  const card = dealCheckInCard({
    deck,
    kinds: ['question'],
    lastPlayedAt: new Map(),
    skippedCardIds: ['q1'],
    random: firstCandidate
  })
  expect(card?.id).toBe('q2')
})

test('deals from swapped-away cards again rather than nothing once all are swapped away', () => {
  const card = dealCheckInCard({
    deck,
    kinds: ['question'],
    lastPlayedAt: new Map(),
    skippedCardIds: ['q1', 'q2'],
    random: firstCandidate
  })
  expect(card?.id).toBe('q1')
})

test('follows a picture with another kind, while questions may follow questions', () => {
  const kinds = ['question', 'picture'] as const
  const cardAfterPicture = dealCheckInCard({
    deck,
    kinds,
    lastPlayedAt: new Map(),
    previousKind: 'picture',
    random: lastCandidate
  })
  expect(cardAfterPicture?.kind).toBe('question')
  const cardAfterQuestion = dealCheckInCard({
    deck,
    kinds,
    lastPlayedAt: new Map(),
    previousKind: 'question',
    random: firstCandidate
  })
  expect(cardAfterQuestion?.id).toBe('q1')
})

test('once every card is played, the one played longest ago comes back first', () => {
  const card = dealCheckInCard({
    deck,
    kinds: ['question'],
    lastPlayedAt: new Map([
      ['q1', 200],
      ['q2', 100]
    ]),
    random: firstCandidate
  })
  expect(card?.id).toBe('q2')
})

test('deals nothing when the deck has no card of the kinds asked for', () => {
  expect(dealCheckInCard({deck: [], kinds: ['question'], lastPlayedAt: new Map()})).toBeNull()
})

const stage = (isComplete: boolean): CheckInStage => ({
  id: `stage${Math.random()}`,
  phaseType: 'checkin',
  teamMemberId: 'tm',
  isComplete,
  isNavigable: true,
  isNavigableByFacilitator: true,
  viewCount: 1
})

const checkInPhase = (
  fields: Partial<CheckInPhase>,
  stages: [CheckInStage, ...CheckInStage[]] = [stage(true)]
): CheckInPhase => ({
  id: 'checkin',
  phaseType: 'checkin',
  stages,
  checkInGreeting: {content: 'Hola', language: 'Spanish'},
  checkInQuestion: '',
  ...fields
})

const reflectPhase = (startAt?: Date): ReflectPhase => ({
  id: 'reflect',
  phaseType: 'reflect',
  teamId: 'team',
  stages: [
    {
      id: 'reflectStage',
      phaseType: 'reflect',
      isComplete: false,
      isNavigable: true,
      isNavigableByFacilitator: true,
      viewCount: 0,
      startAt
    }
  ]
})

const meeting = (createdAt: number, phases: NewMeetingPhase[]) => ({
  createdAt: new Date(createdAt),
  phases
})

test('history reads card ids, and the question text of meetings from before the deck', () => {
  const {lastPlayedAt, previousKind} = getCheckInHistory([
    meeting(2000, [
      checkInPhase({
        checkInQuestion: toStoredCheckInQuestion('What’s something you’re worried about?')
      })
    ]),
    meeting(3000, [checkInPhase({checkInCardId: 'p01'})]),
    meeting(1000, [
      checkInPhase({checkInQuestion: toStoredCheckInQuestion('A question someone typed')})
    ]),
    meeting(4000, [])
  ])
  expect([...lastPlayedAt.entries()]).toEqual([
    ['q003', 2000],
    ['p01', 3000]
  ])
  expect(previousKind).toBe('picture')
})

test('a card counts as played only once the Icebreaker ended', () => {
  const {lastPlayedAt} = getCheckInHistory([
    meeting(1000, [checkInPhase({checkInCardId: 'q002'}, [stage(true), stage(false)])]),
    meeting(2000, [
      checkInPhase({checkInCardId: 'q003'}, [stage(true), stage(false)]),
      reflectPhase(new Date(2500))
    ]),
    meeting(3000, [
      checkInPhase({checkInCardId: 'q004'}, [stage(true), stage(true)]),
      reflectPhase()
    ])
  ])
  expect([...lastPlayedAt.keys()]).toEqual(['q003', 'q004'])
})

test('answered questions include typed and AI-written ones, newest first, each once', () => {
  const answeredQuestions = getAnsweredCheckInQuestions([
    meeting(1000, [
      checkInPhase({checkInQuestion: toStoredCheckInQuestion('What did you cook last weekend?')})
    ]),
    meeting(3000, [
      checkInPhase({checkInQuestion: toStoredCheckInQuestion('What did you cook last weekend')})
    ]),
    meeting(2000, [
      checkInPhase({checkInQuestion: toStoredCheckInQuestion('Where did you grow up?')})
    ]),
    meeting(4000, [
      checkInPhase({checkInQuestion: toStoredCheckInQuestion('Not answered yet?')}, [stage(false)])
    ])
  ])
  expect(answeredQuestions).toEqual(['What did you cook last weekend', 'Where did you grow up?'])
})
