import {createRef} from 'react'
import IdleMeetingsHeader from '../IdleMeetingsHeader'
import IdleMeetingsLink from '../IdleMeetingsLink'
import renderAtRoute, {linkHref} from './renderAtRoute'

test('the idle link takes the team filter to the review', async () => {
  await renderAtRoute('/meetings?teamIds=teamA', {
    '/meetings': <IdleMeetingsLink idleMeetingCount={2} />
  })
  expect(linkHref('2 idle open meetings · Review')).toBe('/meetings/idle?teamIds=teamA')
})

test('the back link takes the team filter back to Activities', async () => {
  await renderAtRoute('/meetings/idle?teamIds=teamA', {
    '/meetings/idle': (
      <IdleMeetingsHeader idleMeetingCount={2} headingRef={createRef<HTMLHeadingElement>()} />
    )
  })
  expect(linkHref('Activities')).toBe('/meetings?teamIds=teamA')
})

test('with no team filter, the idle link adds no search', async () => {
  await renderAtRoute('/meetings', {'/meetings': <IdleMeetingsLink idleMeetingCount={1} />})
  expect(linkHref('1 idle open meeting · Review')).toBe('/meetings/idle')
})

test('with no team filter, the back link adds no search', async () => {
  await renderAtRoute('/meetings/idle', {
    '/meetings/idle': (
      <IdleMeetingsHeader idleMeetingCount={1} headingRef={createRef<HTMLHeadingElement>()} />
    )
  })
  expect(linkHref('Activities')).toBe('/meetings')
})

test('linkHref is undefined when no link has that text', async () => {
  await renderAtRoute('/meetings', {'/meetings': <IdleMeetingsLink idleMeetingCount={1} />})
  expect(linkHref('Activities')).toBeUndefined()
})

test('a second render in one test unmounts the first', async () => {
  const {container: firstContainer} = await renderAtRoute('/meetings', {
    '/meetings': <IdleMeetingsLink idleMeetingCount={1} />
  })
  const {container: secondContainer} = await renderAtRoute('/meetings', {
    '/meetings': <IdleMeetingsLink idleMeetingCount={2} />
  })
  expect(firstContainer.isConnected).toBe(false)
  expect(firstContainer.childElementCount).toBe(0)
  expect(secondContainer.textContent).toBe('2 idle open meetings · Review')
})
