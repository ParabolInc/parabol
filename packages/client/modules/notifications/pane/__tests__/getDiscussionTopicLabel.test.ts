import getDiscussionTopicLabel from '../getDiscussionTopicLabel'

test('a retro topic gives its title', () => {
  expect(getDiscussionTopicLabel({reflectionGroup: {title: 'Flaky CI pipeline'}})).toBe(
    'Topic · Flaky CI pipeline'
  )
})

test('an untitled group reads Discussion', () => {
  expect(getDiscussionTopicLabel({reflectionGroup: {title: null}})).toBe('Discussion')
  expect(getDiscussionTopicLabel({reflectionGroup: {title: ''}})).toBe('Discussion')
})

test('any other stage reads Discussion', () => {
  expect(getDiscussionTopicLabel({})).toBe('Discussion')
  expect(getDiscussionTopicLabel({reflectionGroup: null})).toBe('Discussion')
  expect(getDiscussionTopicLabel(null)).toBe('Discussion')
})
