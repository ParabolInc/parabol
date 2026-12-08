import {isPageMentionHash, PAGE_MENTION_HASH} from '../pageMentionHash'

test('only the mention hash is a mention hash', () => {
  expect(isPageMentionHash('#mention')).toBe(true)
  expect(isPageMentionHash(PAGE_MENTION_HASH)).toBe(true)
  expect(isPageMentionHash('#synced-block-9')).toBe(false)
  expect(isPageMentionHash('#mentions')).toBe(false)
  expect(isPageMentionHash('')).toBe(false)
})
