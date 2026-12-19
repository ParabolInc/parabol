import type {JSONContent} from '@tiptap/core'
import type {DataLoaderInstance} from '../../../../../dataloader/RootDataLoader'
import {getPollBlocks} from '../getPollBlocks'

type StubPoll = {id: number; title: string | null; deletedAt: Date | null}
type StubChoice = {title: string | null; voteUserIds: string[]}

const makeDataLoader = (
  pollsByMeetingId: Record<string, StubPoll[]>,
  choicesByPollId: Record<number, StubChoice[]>
) =>
  ({
    get: (loaderName: string) => {
      if (loaderName === 'pollsByMeetingId') {
        return {load: async (meetingId: string) => pollsByMeetingId[meetingId] ?? []}
      }
      if (loaderName === 'pollOptions') {
        return {load: async (pollId: number) => choicesByPollId[pollId] ?? []}
      }
      throw new Error(`Unexpected loader ${loaderName}`)
    }
  }) as unknown as DataLoaderInstance

const textOf = (block: JSONContent) => block.content?.[0]?.text

const choiceLines = (bulletList: JSONContent | undefined) =>
  (bulletList?.content ?? []).map((listItem) => {
    const textNode = listItem.content?.[0]?.content?.[0]
    return {text: textNode?.text, isBold: textNode?.marks?.some(({type}) => type === 'bold')}
  })

test('two polls produce a heading and bullets in choice order, with the tied top choices bold', async () => {
  const dataLoader = makeDataLoader(
    {
      meeting1: [
        {id: 1, title: 'Where to eat?', deletedAt: null},
        {id: 2, title: 'Ship it?', deletedAt: null}
      ]
    },
    {
      1: [
        {title: 'Tacos', voteUserIds: ['a', 'b', 'c']},
        {title: 'Ramen', voteUserIds: ['d']},
        {title: 'Pizza', voteUserIds: ['e', 'f', 'g']}
      ],
      2: [
        {title: 'Yes', voteUserIds: ['a']},
        {title: 'No', voteUserIds: []}
      ]
    }
  )
  const blocks = await getPollBlocks('meeting1', dataLoader)
  expect(blocks.map(({type}) => type)).toEqual([
    'heading',
    'paragraph',
    'bulletList',
    'paragraph',
    'bulletList'
  ])
  expect(blocks[0]!.attrs).toEqual({level: 2})
  expect(textOf(blocks[0]!)).toBe('2 Polls')
  expect(textOf(blocks[1]!)).toBe('Where to eat?')
  expect(choiceLines(blocks[2])).toEqual([
    {text: 'Tacos · 3 votes (43%)', isBold: true},
    {text: 'Ramen · 1 vote (14%)', isBold: undefined},
    {text: 'Pizza · 3 votes (43%)', isBold: true}
  ])
  expect(textOf(blocks[3]!)).toBe('Ship it?')
  expect(choiceLines(blocks[4])).toEqual([
    {text: 'Yes · 1 vote (100%)', isBold: true},
    {text: 'No · 0 votes (0%)', isBold: undefined}
  ])
})

test('a pick-any poll shows each choice as a share of the people who voted', async () => {
  const dataLoader = makeDataLoader(
    {meeting1: [{id: 1, title: 'Which days?', deletedAt: null}]},
    {
      1: [
        {title: 'Monday', voteUserIds: ['a', 'b', 'c', 'd']},
        {title: 'Tuesday', voteUserIds: ['a', 'b']},
        {title: 'Friday', voteUserIds: []}
      ]
    }
  )
  const blocks = await getPollBlocks('meeting1', dataLoader)
  expect(choiceLines(blocks[2])).toEqual([
    {text: 'Monday · 4 votes (100%)', isBold: true},
    {text: 'Tuesday · 2 votes (50%)', isBold: undefined},
    {text: 'Friday · 0 votes (0%)', isBold: undefined}
  ])
})

test('no polls produce []', async () => {
  const dataLoader = makeDataLoader({}, {})
  expect(await getPollBlocks('meeting1', dataLoader)).toEqual([])
})

test('a poll with no votes shows 0% on every choice and bolds nothing', async () => {
  const dataLoader = makeDataLoader(
    {meeting1: [{id: 1, title: 'Anyone?', deletedAt: null}]},
    {
      1: [
        {title: 'Maybe', voteUserIds: []},
        {title: 'Perhaps', voteUserIds: []}
      ]
    }
  )
  const blocks = await getPollBlocks('meeting1', dataLoader)
  expect(textOf(blocks[0]!)).toBe('1 Poll')
  expect(choiceLines(blocks[2])).toEqual([
    {text: 'Maybe · 0 votes (0%)', isBold: undefined},
    {text: 'Perhaps · 0 votes (0%)', isBold: undefined}
  ])
})

test('skips legacy polls without a title and deleted polls', async () => {
  const dataLoader = makeDataLoader(
    {
      meeting1: [
        {id: 1, title: null, deletedAt: null},
        {id: 2, title: 'Removed', deletedAt: new Date('2026-12-18T12:00:00.000Z')},
        {id: 3, title: 'Kept', deletedAt: null}
      ]
    },
    {
      1: [{title: 'Old', voteUserIds: ['a']}],
      2: [{title: 'Gone', voteUserIds: ['a']}],
      3: [
        {title: 'Up', voteUserIds: ['a']},
        {title: 'Down', voteUserIds: []}
      ]
    }
  )
  const blocks = await getPollBlocks('meeting1', dataLoader)
  expect(textOf(blocks[0]!)).toBe('1 Poll')
  expect(blocks.filter(({type}) => type === 'paragraph').map(textOf)).toEqual(['Kept'])
})

test('only legacy polls produce []', async () => {
  const dataLoader = makeDataLoader(
    {meeting1: [{id: 1, title: null, deletedAt: null}]},
    {1: [{title: 'Old', voteUserIds: ['a']}]}
  )
  expect(await getPollBlocks('meeting1', dataLoader)).toEqual([])
})

test('never writes who voted', async () => {
  const dataLoader = makeDataLoader(
    {meeting1: [{id: 1, title: 'Secret?', deletedAt: null}]},
    {
      1: [
        {title: 'Yes', voteUserIds: ['user-sally-secret']},
        {title: 'No', voteUserIds: []}
      ]
    }
  )
  const blocks = await getPollBlocks('meeting1', dataLoader)
  expect(JSON.stringify(blocks)).not.toContain('user-sally-secret')
})
