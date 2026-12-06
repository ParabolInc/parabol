import getCommentThreadExcerpt from '../getCommentThreadExcerpt'

const threadables = [{id: 'comment1'}, {id: 'task1'}, {id: 'comment2'}, {id: 'comment3'}]
const excerptIds = (
  comment: {id: string; threadParentId: string | null | undefined},
  hasItemBefore: boolean
) => getCommentThreadExcerpt(threadables, comment, hasItemBefore).map(({id}) => id)

test('a top-level mention shows the item before it, then itself', () => {
  expect(excerptIds({id: 'comment2', threadParentId: null}, true)).toEqual(['task1', 'comment2'])
})

test('the first item has nothing before it', () => {
  expect(excerptIds({id: 'comment1', threadParentId: null}, true)).toEqual(['comment1'])
})

test.each([true, false])(
  'a reply shows its top-level row only (item before asked for: %s)',
  (hasItemBefore) => {
    expect(excerptIds({id: 'reply1', threadParentId: 'comment2'}, hasItemBefore)).toEqual([
      'comment2'
    ])
  }
)

test('without the item before, a top-level comment shows only itself', () => {
  expect(excerptIds({id: 'comment2', threadParentId: undefined}, false)).toEqual(['comment2'])
})

test.each([
  ['a top-level comment', {id: 'comment9', threadParentId: null}],
  ['a reply', {id: 'reply9', threadParentId: 'comment9'}]
])('a comment missing from the thread shows nothing (%s)', (_caseName, missingComment) => {
  expect(excerptIds(missingComment, true)).toEqual([])
})

test("hands back the thread's own items", () => {
  const [itemBefore, mentionRow] = getCommentThreadExcerpt(
    threadables,
    {id: 'comment2', threadParentId: null},
    true
  )
  expect(itemBefore).toBe(threadables[1])
  expect(mentionRow).toBe(threadables[2])
})
