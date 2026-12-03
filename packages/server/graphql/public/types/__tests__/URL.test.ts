import {Kind} from 'graphql'
import URL from '../URL'

const badUserInput = (message: string) =>
  expect.objectContaining({message, extensions: {code: 'BAD_USER_INPUT'}})

test.each([
  'https://gitlab.example.com',
  'http://gitlab.example.com',
  'HTTPS://GitLab.Example.com/',
  'https://gitlab.example.com:8443/gitlab',
  'http://10.0.0.5:8065/hooks/abc',
  'https://example.com/webhooks/abc@def?api-version=2016-06-01&sig=a%2Fb#top',
  ' https://gitlab.example.com '
])('returns %j as it was sent', (value) => {
  expect(URL.parseValue!(value)).toBe(value)
  expect(URL.parseLiteral!({kind: Kind.STRING, value}, {})).toBe(value)
})

test.each([
  'ftp://example.com',
  'mailto:jane@example.com',
  'file:///https://example.com',
  'ftp://example.com/https://example.com',
  'mailto:jane@example.com?body=https://example.com',
  'gitlab.example.com',
  '//gitlab.example.com',
  'https:gitlab.example.com',
  'https:/gitlab.example.com',
  'gitlab.example.com/https://example.com',
  '/redirect?url=https://example.com',
  'Our server: https://gitlab.example.com',
  '<https://gitlab.example.com>',
  'https://gitlab.example.com:99999',
  'https://'
])('rejects %j', (value) => {
  const notAValidURL = badUserInput('Not a valid URL')
  expect(() => URL.parseValue!(value)).toThrow(notAValidURL)
  expect(() => URL.parseLiteral!({kind: Kind.STRING, value}, {})).toThrow(notAValidURL)
})

test('checks the type and length', () => {
  expect(() => URL.parseValue!(42)).toThrow(badUserInput('URL must be a string, not number'))
  expect(() => URL.parseLiteral!({kind: Kind.INT, value: '42'}, {})).toThrow(
    badUserInput('URL must be a string, not a IntValue')
  )
  expect(() => URL.parseValue!('')).toThrow(badUserInput('URL must have a minimum length of 1'))

  const longestURL = 'https://example.com/'.padEnd(2083, 'a')
  expect(URL.parseValue!(longestURL)).toBe(longestURL)
  expect(() => URL.parseValue!(`${longestURL}a`)).toThrow(badUserInput('URL is too long'))
})
