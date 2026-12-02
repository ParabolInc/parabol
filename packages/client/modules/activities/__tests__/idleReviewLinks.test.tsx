import {createRef} from 'react'
import IdleMeetingsHeader from '../IdleMeetingsHeader'
import IdleMeetingsLink from '../IdleMeetingsLink'
import renderAtRoute, {linkHref} from './renderAtRoute'

test('the idle link takes the team filter to the review', async () => {
  await renderAtRoute('/meetings?teamIds=teamA', <IdleMeetingsLink idleMeetingCount={2} />)
  expect(linkHref('2 idle open meetings · Review')).toBe('/meetings/idle?teamIds=teamA')
})

test('the back link takes the team filter back to Activities', async () => {
  await renderAtRoute(
    '/meetings/idle?teamIds=teamA',
    <IdleMeetingsHeader idleMeetingCount={2} headingRef={createRef<HTMLHeadingElement>()} />
  )
  expect(linkHref('Activities')).toBe('/meetings?teamIds=teamA')
})

test('with no team filter, the idle link adds no search', async () => {
  await renderAtRoute('/meetings', <IdleMeetingsLink idleMeetingCount={1} />)
  expect(linkHref('1 idle open meeting · Review')).toBe('/meetings/idle')
})

test('with no team filter, the back link adds no search', async () => {
  await renderAtRoute(
    '/meetings/idle',
    <IdleMeetingsHeader idleMeetingCount={1} headingRef={createRef<HTMLHeadingElement>()} />
  )
  expect(linkHref('Activities')).toBe('/meetings')
})

test('linkHref is undefined when no link has that text', async () => {
  await renderAtRoute('/meetings', <IdleMeetingsLink idleMeetingCount={1} />)
  expect(linkHref('Activities')).toBeUndefined()
})
