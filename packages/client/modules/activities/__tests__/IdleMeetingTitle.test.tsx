import IdleMeetingTitle from '../IdleMeetingTitle'
import renderAtRoute from './renderAtRoute'

const onRowClick = jest.fn()

const renderTitle = (isLocked: boolean) =>
  renderAtRoute('/meetings/idle', {
    '/meetings/idle': (
      <div onClick={onRowClick}>
        <IdleMeetingTitle
          meetingId='meetingA'
          name='Retro A'
          meetingType='retrospective'
          isRecurring={false}
          isLocked={isLocked}
        />
      </div>
    ),
    '/meet/$meetingId': null
  })

afterEach(() => onRowClick.mockReset())

test('the name opens the meeting in a new tab', async () => {
  const {container} = await renderTitle(false)
  const link = container.querySelector('a')!
  expect(link.textContent).toBe('Retro A')
  expect(link.getAttribute('href')).toBe('/meet/meetingA')
  expect(link.getAttribute('target')).toBe('_blank')
  expect(link.getAttribute('aria-label')).toBe('Open Retro A in a new tab')
})

test('clicking the name does not reach the row', async () => {
  const {container} = await renderTitle(false)
  const link = container.querySelector('a')!
  link.addEventListener('click', (event) => event.preventDefault())
  link.dispatchEvent(new MouseEvent('click', {bubbles: true}))
  expect(onRowClick).not.toHaveBeenCalled()
})

test('a locked review shows the name without a link', async () => {
  const {container} = await renderTitle(true)
  expect(container.querySelector('a')).toBeNull()
  expect(container.textContent).toContain('Retro A')
})
