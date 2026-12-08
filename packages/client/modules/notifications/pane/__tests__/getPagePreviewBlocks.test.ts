import getPagePreviewBlocks, {PAGE_PREVIEW_MAX_BLOCKS} from '../getPagePreviewBlocks'

const textBlock = (text: string, isHeading = false) => ({kind: 'text', text, isHeading})

test('leaves out the title and keeps a paragraph and a list', () => {
  expect(
    getPagePreviewBlocks('# Q4 plan\n\nGoals for Q4: ship it.\n\n- Registry GA\n- Onboarding')
  ).toEqual([
    {kind: 'text', text: 'Goals for Q4: ship it.', isHeading: false},
    {kind: 'list', isOrdered: false, items: ['Registry GA', 'Onboarding']}
  ])
})

test('keeps at most three blocks', () => {
  const fiveParagraphs = ['# Plan', 'One', 'Two', 'Three', 'Four', 'Five'].join('\n\n')
  expect(getPagePreviewBlocks(fiveParagraphs)).toHaveLength(PAGE_PREVIEW_MAX_BLOCKS)
  expect(getPagePreviewBlocks(fiveParagraphs)).toEqual([
    textBlock('One'),
    textBlock('Two'),
    textBlock('Three')
  ])
  expect(getPagePreviewBlocks(fiveParagraphs, 1)).toEqual([textBlock('One')])
})

test('flattens bold, links and inline code to their words', () => {
  expect(getPagePreviewBlocks('# Plan\n\n**Goals** for [Q4](https://x.test) and `code`')).toEqual([
    textBlock('Goals for Q4 and code')
  ])
})

test('skips tables, rules, raw HTML and empty blocks', () => {
  const markdown = [
    '# Plan',
    '| Name | Owner |\n| --- | --- |\n| Alpha | Ann |',
    '---',
    '<div>Banner</div>',
    '![](https://x.test/diagram.png)',
    'Kept'
  ].join('\n\n')
  expect(getPagePreviewBlocks(markdown)).toEqual([textBlock('Kept')])
})

test('has nothing to show for a Page with only a title', () => {
  expect(getPagePreviewBlocks('# Q4 plan')).toEqual([])
})

test('an ordered list stays ordered and shows its top-level items', () => {
  expect(getPagePreviewBlocks('# Plan\n\n1. Freeze\n   1. Tell the team\n2. Ship')).toEqual([
    {kind: 'list', isOrdered: true, items: ['Freeze', 'Ship']}
  ])
})

test('an untitled Page keeps its first paragraph', () => {
  expect(getPagePreviewBlocks('\n\nShip steps: freeze the branch.')).toEqual([
    textBlock('Ship steps: freeze the branch.')
  ])
})

test('a synced block keeps its first block', () => {
  expect(getPagePreviewBlocks('\n\n## Escalation\n\nPage the on-call.')).toEqual([
    textBlock('Escalation', true),
    textBlock('Page the on-call.')
  ])
})

test('quotes and code read as text', () => {
  expect(getPagePreviewBlocks('# Plan\n\n> Ship **small**\n\n```\npnpm build\n```')).toEqual([
    textBlock('Ship small'),
    textBlock('pnpm build')
  ])
})

test('a task list reads as a list of its tasks', () => {
  expect(getPagePreviewBlocks('# Plan\n\n- [ ] Freeze the branch\n- [x] Tag the release')).toEqual([
    {kind: 'list', isOrdered: false, items: ['Freeze the branch', 'Tag the release']}
  ])
})

test('skips the blocks only Pages have, such as a link to a child Page', () => {
  const markdown = [
    '# Plan',
    ':::pageLinkBlock {pageCode="12" title="Child plan" canonical}\n\n\n\n:::',
    'Kept'
  ].join('\n\n')
  expect(getPagePreviewBlocks(markdown)).toEqual([textBlock('Kept')])
})

test('reads a mention as the name and & < > as typed', () => {
  expect(
    getPagePreviewBlocks(
      '# Plan\n\n&gt; 5 asked [@ id="user1" label="Ann"] about &lt;b> &amp; more'
    )
  ).toEqual([textBlock('> 5 asked Ann about <b> & more')])
})

test('a Page mention excerpt keeps its first block', () => {
  expect(
    getPagePreviewBlocks(
      'The platform lands in Now.\n\nTimeline retros: [@ id="u1" label="Jordan"] can you run the pilot?',
      2,
      {hasTitle: false, mentionPrefix: '@'}
    )
  ).toEqual([
    textBlock('The platform lands in Now.'),
    textBlock('Timeline retros: @Jordan can you run the pilot?')
  ])
})

test('a mention in the title alone is kept as a heading', () => {
  expect(
    getPagePreviewBlocks('# Roadmap for [@ id="u1" label="Jordan"]', 2, {
      hasTitle: false,
      mentionPrefix: '@'
    })
  ).toEqual([textBlock('Roadmap for @Jordan', true)])
})

test('a title is still left out unless the markdown says it has none', () => {
  expect(
    getPagePreviewBlocks('# Roadmap for [@ id="u1" label="Jordan"]\n\nBody', 2, {
      mentionPrefix: '@'
    })
  ).toEqual([textBlock('Body')])
})
