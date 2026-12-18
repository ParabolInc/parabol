import {createPGTables, truncatePGTables} from '../../../__tests__/common'
import {toStoredIcebreakerQuestion} from '../../../utils/icebreakerQuestion'
import getKysely from '../../getKysely'
import type {IcebreakerCard} from '../../types'
import type {
  CheckInPhase,
  CheckInStage,
  NewMeetingPhase,
  ReflectPhase
} from '../../types/NewMeetingPhase'
import dealIcebreakerCard from '../dealIcebreakerCard'
import getAnsweredIcebreakerQuestions from '../getAnsweredIcebreakerQuestions'

const TEST_SCHEMA = 'dealIcebreakerCardTest'
const teamId = 'team1'

const spectrum = {
  artworkKey: 'recharge',
  start: {label: 'Alone', description: 'A quiet room and time to yourself'},
  end: {label: 'With people', description: 'A full table and plenty of talk'}
}
const deck: IcebreakerCard[] = [
  {id: 'q1', kind: 'question', text: 'First question?', spectrum: null},
  {id: 'q2', kind: 'question', text: 'Second question?', spectrum: null},
  {id: 'p1', kind: 'picture', text: 'Show us your week.', spectrum: null},
  {id: 'p2', kind: 'picture', text: 'Show us your desk.', spectrum: null},
  {id: 's1', kind: 'spectrum', text: 'Where do you recharge?', spectrum},
  {id: 's2', kind: 'spectrum', text: 'When do you do your best work?', spectrum}
]

const stage = (isComplete: boolean): CheckInStage => ({
  id: `stage${Math.random()}`,
  phaseType: 'checkin',
  teamMemberId: 'teamMember1',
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
  teamId,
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

let meetingCount = 0
const addMeeting = async (createdAt: number, phases: NewMeetingPhase[], meetingTeamId = teamId) => {
  meetingCount++
  await getKysely()
    .insertInto('NewMeeting')
    .values({
      id: `meeting${meetingCount}`,
      teamId: meetingTeamId,
      createdAt: new Date(createdAt),
      facilitatorStageId: 'checkinStage',
      facilitatorUserId: 'user1',
      meetingType: 'retrospective',
      name: `Retro ${meetingCount}`,
      meetingCount,
      meetingNumber: meetingCount,
      phases: JSON.stringify(phases)
    })
    .execute()
}

const playCard = (icebreakerCardId: string, playedAt: number) =>
  addMeeting(playedAt, [checkInPhase({icebreakerCardId})])

beforeAll(async () => {
  const pg = getKysely(TEST_SCHEMA)
  await pg.schema.createSchema(TEST_SCHEMA).ifNotExists().execute()
  await createPGTables('IcebreakerCard', 'NewMeeting')
})

beforeEach(async () => {
  await truncatePGTables('IcebreakerCard', 'NewMeeting')
  await getKysely().insertInto('IcebreakerCard').values(deck).execute()
})

afterAll(async () => {
  const pg = getKysely()
  await pg.schema.dropSchema(TEST_SCHEMA).cascade().execute()
  await pg.destroy()
})

describe('dealIcebreakerCard', () => {
  it('deals a team that never played any of the kinds asked for', async () => {
    const card = await dealIcebreakerCard(teamId, ['picture'])
    expect(card.kind).toBe('picture')
    expect(card).toEqual(deck.find(({id}) => id === card.id))
  })

  it('deals an unplayed card before repeating one, even of the kind the team played last', async () => {
    await playCard('q1', 1000)
    await playCard('q2', 2000)
    await playCard('p1', 3000)
    await playCard('p2', 3500)
    await playCard('s1', 4000)
    const card = await dealIcebreakerCard(teamId, ['question', 'picture', 'spectrum'])
    expect(card.id).toBe('s2')
  })

  it('skips cards the team has played while unplayed ones remain', async () => {
    await playCard('q1', 1000)
    const card = await dealIcebreakerCard(teamId, ['question'])
    expect(card.id).toBe('q2')
  })

  it('never deals a card swapped away in this meeting', async () => {
    const card = await dealIcebreakerCard(teamId, ['question'], ['q1'])
    expect(card.id).toBe('q2')
  })

  it('repeats a played card before dealing one swapped away in this meeting', async () => {
    await playCard('q1', 1000)
    const card = await dealIcebreakerCard(teamId, ['question'], ['q2'])
    expect(card.id).toBe('q1')
  })

  it('deals from swapped-away cards again rather than nothing once all are swapped away', async () => {
    await playCard('q1', 1000)
    const card = await dealIcebreakerCard(teamId, ['question'], ['q1', 'q2'])
    expect(card.id).toBe('q2')
  })

  it('once every card is played, deals the one played longest ago', async () => {
    await playCard('q1', 2000)
    await playCard('q2', 1000)
    const card = await dealIcebreakerCard(teamId, ['question'])
    expect(card.id).toBe('q2')
  })

  it('follows a picture with another kind', async () => {
    await playCard('q1', 1000)
    await playCard('p1', 2000)
    const card = await dealIcebreakerCard(teamId, ['question', 'picture'])
    expect(card.id).toBe('q2')
  })

  it('prefers another kind over an older card of the kind played last', async () => {
    await playCard('s2', 1000)
    await playCard('q1', 2000)
    await playCard('q2', 3000)
    await playCard('s1', 4000)
    const card = await dealIcebreakerCard(teamId, ['question', 'spectrum'])
    expect(card.id).toBe('q1')
  })

  it('lets a question follow a question', async () => {
    await playCard('q2', 1000)
    await playCard('p1', 2000)
    await playCard('p2', 3000)
    await playCard('q1', 4000)
    const card = await dealIcebreakerCard(teamId, ['question', 'picture'])
    expect(card.id).toBe('q2')
  })

  it('reads history by card id alone, ignoring a question with no card that matches one', async () => {
    await addMeeting(1000, [
      checkInPhase({checkInQuestion: toStoredIcebreakerQuestion('First question?')})
    ])
    await playCard('q2', 2000)
    const card = await dealIcebreakerCard(teamId, ['question'])
    expect(card.id).toBe('q1')
  })

  it('counts a card as played only once the Icebreaker ended', async () => {
    await addMeeting(1000, [checkInPhase({icebreakerCardId: 'q1'}, [stage(true), stage(false)])])
    await addMeeting(2000, [
      checkInPhase({icebreakerCardId: 'q2'}, [stage(true), stage(false)]),
      reflectPhase(new Date(2500))
    ])
    await addMeeting(3000, [
      checkInPhase({icebreakerCardId: 'p1'}, [stage(true), stage(true)]),
      reflectPhase()
    ])
    expect((await dealIcebreakerCard(teamId, ['question'])).id).toBe('q1')
    expect((await dealIcebreakerCard(teamId, ['picture'])).id).toBe('p2')
  })

  it('counts only the meetings of the team it deals for', async () => {
    await playCard('q2', 1000)
    await addMeeting(2000, [checkInPhase({icebreakerCardId: 'q1'})], 'otherTeam')
    const card = await dealIcebreakerCard(teamId, ['question'])
    expect(card.id).toBe('q1')
  })

  it('reports a deck with no card of the kinds asked for as a bug, rather than dealing nothing', async () => {
    await getKysely().deleteFrom('IcebreakerCard').where('kind', '=', 'spectrum').execute()
    await expect(dealIcebreakerCard(teamId, ['spectrum'])).rejects.toThrow('has no spectrum cards')
  })
})

describe('getAnsweredIcebreakerQuestions', () => {
  it('includes typed and AI-written questions, newest first, each once', async () => {
    const answer = (createdAt: number, question: string, stages?: [CheckInStage]) =>
      addMeeting(createdAt, [
        checkInPhase({checkInQuestion: toStoredIcebreakerQuestion(question)}, stages)
      ])
    await answer(1000, 'What did you cook last weekend?')
    await answer(3000, 'What did you cook last weekend')
    await answer(2000, 'Where did you grow up?')
    await answer(4000, 'Not answered yet?', [stage(false)])
    expect(await getAnsweredIcebreakerQuestions(teamId, 40)).toEqual([
      'What did you cook last weekend',
      'Where did you grow up?'
    ])
    expect(await getAnsweredIcebreakerQuestions(teamId, 1)).toEqual([
      'What did you cook last weekend'
    ])
  })
})
