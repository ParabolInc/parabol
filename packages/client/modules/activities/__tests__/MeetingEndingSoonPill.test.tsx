import '../../../tiptap/extensions/__tests__/installHappyDom'
import dayjs from 'dayjs'
import {renderToStaticMarkup} from 'react-dom/server'
import MeetingEndingSoonPill from '../MeetingEndingSoonPill'

const NOW = new Date(2026, 11, 17, 12)
const endsInDays = (days: number) => dayjs(NOW).add(days, 'day').toISOString()

beforeEach(() => {
  jest.useFakeTimers({now: NOW})
})

afterEach(() => {
  jest.useRealTimers()
})

const render = (days: number) =>
  renderToStaticMarkup(<MeetingEndingSoonPill autoEndsAt={endsInDays(days)} />)
const classesOf = (markup: string) => markup.match(/class="([^"]*)"/)?.[1]?.split(' ') ?? []
const textOf = (markup: string) => {
  const host = document.createElement('div')
  host.innerHTML = markup
  return host.textContent ?? ''
}

test('reads the date with a clock beside it, so the warning is words and a shape, not a color', () => {
  const markup = render(30)
  expect(textOf(markup)).toBe('Ends Jan 16')
  expect(markup).toContain('<svg')
  expect(markup).toContain('aria-hidden="true"')
})

test('is dark slate on a pale pill until the last week, which stays readable on every meeting’s hue', () => {
  const classes = classesOf(render(8))
  expect(classes).toEqual(expect.arrayContaining(['bg-[#fffc]', 'text-slate-700']))
  expect(classes).not.toContain('bg-tomato-700')
})

test('fills solid tomato with white text inside the last 7 days', () => {
  const classes = classesOf(render(7))
  expect(classes).toEqual(expect.arrayContaining(['bg-tomato-700', 'text-white']))
  expect(classes).not.toContain('text-slate-700')
})

test('switches at 8 days, not 7: Dec 25 is tinted and in 7 days is filled', () => {
  expect(classesOf(render(8))).not.toContain('bg-tomato-700')
  expect(textOf(render(8))).toBe('Ends Dec 25')
  expect(classesOf(render(7))).toContain('bg-tomato-700')
  expect(textOf(render(7))).toBe('Ends in 7 days')
})

test('says tomorrow and today in the filled treatment', () => {
  expect(textOf(render(1))).toBe('Ends tomorrow')
  expect(classesOf(render(1))).toContain('bg-tomato-700')
  expect(textOf(render(0))).toBe('Ends today')
})

test('a date the sweep has already passed reads Ends soon in the filled treatment', () => {
  expect(textOf(render(-2))).toBe('Ends soon')
  expect(classesOf(render(-2))).toContain('bg-tomato-700')
})

test('has no button or link, so there is nothing to dismiss or hide', () => {
  const markup = render(30)
  expect(markup).not.toMatch(/<(button|a)[\s>]/)
})
