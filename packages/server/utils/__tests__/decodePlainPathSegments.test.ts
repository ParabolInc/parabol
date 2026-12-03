import decodePlainPathSegments from '../decodePlainPathSegments'

test.each([
  ['a file', 'app_0123456789abcdef0123.js', ['app_0123456789abcdef0123.js']],
  ['a nested file', 'images/foo.png', ['images', 'foo.png']],
  ['names with dots', '.images/.../a..b@3x.png', ['.images', '...', 'a..b@3x.png']],
  ['a space', 'team%20photo.png', ['team photo.png']],
  ['a plus', 'a+b%2Bc.png', ['a+b+c.png']],
  ['a percent sign', '100%25.png', ['100%.png']],
  ['encoded characters', 'User/local%7Cabc/a%26b.png', ['User', 'local|abc', 'a&b.png']],
  ['twice-encoded characters once', 'local%257Cabc/a%2520b.png', ['local%7Cabc', 'a%20b.png']],
  ['non-ASCII characters', 'caf%C3%A9/会議.png', ['café', '会議.png']]
])('decodes %s', (_description, rawPath, segments) => {
  expect(decodePlainPathSegments(rawPath)).toEqual(segments)
})

test.each([
  ['an empty path', ''],
  ['an empty segment', 'images//foo.png'],
  ['a trailing slash', 'images/'],
  ['a dot', 'images/./foo.png'],
  ['a dot-dot', 'images/../foo.png'],
  ['an encoded dot', 'images/%2e/foo.png'],
  ['an encoded dot-dot', 'images/%2E%2e/foo.png'],
  ['a half-encoded dot-dot', 'images/.%2e/foo.png'],
  ['a dot-dot before a space', 'images/..%20'],
  ['an encoded slash', 'images%2Ffoo.png'],
  ['a backslash', 'images\\foo.png'],
  ['an encoded backslash', 'images%5Cfoo.png'],
  ['an encoded ?', 'foo%3F.png'],
  ['a #', 'foo#.png'],
  ['an encoded #', 'foo%23.png'],
  ['an encoded U+0000', 'foo%00.png'],
  ['an encoded line break', 'foo%0D%0A.png'],
  ['an encoded U+001F', 'foo%1F.png'],
  ['an encoded U+007F', 'foo%7F.png'],
  ['an escape that is not hex', 'foo%zz.png'],
  ['an escape that is cut off', 'foo.png%2'],
  ['an escape that is not UTF-8', 'foo%C3.png']
])('refuses %s', (_description, rawPath) => {
  expect(decodePlainPathSegments(rawPath)).toBeNull()
})

test.each([
  '%2e',
  '%2E%2e',
  '.%2e',
  '%2e.',
  '%2e%2e ',
  '..%2F',
  'a%5cb',
  'a%3Fb',
  'a%23b',
  'a%00b',
  'a%1fb',
  'a%7Fb',
  '100%a%2fb'
])('refuses a segment that decodes to %j', (segment) => {
  expect(decodePlainPathSegments(`images/${encodeURIComponent(segment)}`)).toBeNull()
})
