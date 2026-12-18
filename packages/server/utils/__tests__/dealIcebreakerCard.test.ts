import type {IcebreakerCard} from '../../postgres/types'
import type {
  CheckInPhase,
  CheckInStage,
  NewMeetingPhase,
  ReflectPhase
} from '../../postgres/types/NewMeetingPhase'
import {
  dealIcebreakerCard,
  getAnsweredIcebreakerQuestions,
  getIcebreakerHistory,
  toStoredIcebreakerQuestion
} from '../dealIcebreakerCard'

const deck: IcebreakerCard[] = [
  {
    spectrum: null,
    legacyTexts: ['Old first question?'],
    id: 'q1',
    kind: 'question',
    text: 'First question?'
  },
  {spectrum: null, legacyTexts: [], id: 'q2', kind: 'question', text: 'Second question?'},
  {spectrum: null, legacyTexts: [], id: 'p1', kind: 'picture', text: 'Show us your week.'},
  {
    id: 's1',
    kind: 'spectrum',
    text: 'Where do you recharge?',
    legacyTexts: [],
    spectrum: {
      artworkKey: 'recharge',
      start: {label: 'Alone', description: 'A quiet room and time to yourself'},
      end: {label: 'With people', description: 'A full table and plenty of talk'}
    }
  }
]
const firstCandidate = () => 0
const lastCandidate = () => 0.999

test('deals an unplayed card before repeating one, even of the kind the team played last', () => {
  const secondSpectrum: IcebreakerCard = {
    ...deck[3]!,
    id: 's2',
    text: 'Where do you do your best work?'
  }
  const card = dealIcebreakerCard({
    deck: [...deck, secondSpectrum],
    kinds: ['question', 'picture', 'spectrum'],
    lastPlayedAt: new Map([
      ['q1', 1],
      ['q2', 2],
      ['p1', 3],
      ['s1', 4]
    ]),
    previousKind: 'spectrum',
    random: firstCandidate
  })
  expect(card?.id).toBe('s2')
})

test('deals only the kinds this server can show', () => {
  const card = dealIcebreakerCard({
    deck,
    kinds: ['question'],
    lastPlayedAt: new Map(),
    random: lastCandidate
  })
  expect(card?.id).toBe('q2')
})

test('skips cards the team has played while unplayed ones remain', () => {
  const card = dealIcebreakerCard({
    deck,
    kinds: ['question'],
    lastPlayedAt: new Map([['q1', 100]]),
    random: firstCandidate
  })
  expect(card?.id).toBe('q2')
})

test('never deals a card swapped away in this meeting', () => {
  const card = dealIcebreakerCard({
    deck,
    kinds: ['question'],
    lastPlayedAt: new Map(),
    skippedCardIds: ['q1'],
    random: firstCandidate
  })
  expect(card?.id).toBe('q2')
})

test('deals from swapped-away cards again rather than nothing once all are swapped away', () => {
  const card = dealIcebreakerCard({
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
  const cardAfterPicture = dealIcebreakerCard({
    deck,
    kinds,
    lastPlayedAt: new Map(),
    previousKind: 'picture',
    random: lastCandidate
  })
  expect(cardAfterPicture?.kind).toBe('question')
  const cardAfterQuestion = dealIcebreakerCard({
    deck,
    kinds,
    lastPlayedAt: new Map(),
    previousKind: 'question',
    random: firstCandidate
  })
  expect(cardAfterQuestion?.id).toBe('q1')
})

test('once every card is played, the one played longest ago comes back first', () => {
  const card = dealIcebreakerCard({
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

test('reports a deck with no card of the kinds asked for as a bug, rather than dealing nothing', () => {
  expect(() =>
    dealIcebreakerCard({deck: [], kinds: ['question'], lastPlayedAt: new Map()})
  ).toThrow('has no question cards')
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

test('history reads card ids and old wording, ignoring a custom question matching a card', () => {
  const {lastPlayedAt, previousKind} = getIcebreakerHistory(
    [
      meeting(2000, [
        checkInPhase({checkInQuestion: toStoredIcebreakerQuestion('Old first question?')})
      ]),
      meeting(3000, [checkInPhase({icebreakerCardId: 'p1'})]),
      meeting(1000, [checkInPhase({checkInQuestion: 'A question someone typed'})]),
      meeting(4000, []),
      meeting(5000, [checkInPhase({icebreakerCardId: null, checkInQuestion: 'Second question?'})])
    ],
    deck
  )
  expect([...lastPlayedAt.entries()]).toEqual([
    ['q1', 2000],
    ['p1', 3000]
  ])
  expect(previousKind).toBe('picture')
})

test('a card counts as played only once the Icebreaker ended', () => {
  const {lastPlayedAt} = getIcebreakerHistory(
    [
      meeting(1000, [checkInPhase({icebreakerCardId: 'q002'}, [stage(true), stage(false)])]),
      meeting(2000, [
        checkInPhase({icebreakerCardId: 'q003'}, [stage(true), stage(false)]),
        reflectPhase(new Date(2500))
      ]),
      meeting(3000, [
        checkInPhase({icebreakerCardId: 'q004'}, [stage(true), stage(true)]),
        reflectPhase()
      ])
    ],
    deck
  )
  expect([...lastPlayedAt.keys()]).toEqual(['q003', 'q004'])
})

test('answered questions include typed and AI-written ones, newest first, each once', () => {
  const answeredQuestions = getAnsweredIcebreakerQuestions([
    meeting(1000, [
      checkInPhase({checkInQuestion: toStoredIcebreakerQuestion('What did you cook last weekend?')})
    ]),
    meeting(3000, [
      checkInPhase({checkInQuestion: toStoredIcebreakerQuestion('What did you cook last weekend')})
    ]),
    meeting(2000, [
      checkInPhase({checkInQuestion: toStoredIcebreakerQuestion('Where did you grow up?')})
    ]),
    meeting(4000, [
      checkInPhase({checkInQuestion: toStoredIcebreakerQuestion('Not answered yet?')}, [
        stage(false)
      ])
    ])
  ])
  expect(answeredQuestions).toEqual(['What did you cook last weekend', 'Where did you grow up?'])
})
