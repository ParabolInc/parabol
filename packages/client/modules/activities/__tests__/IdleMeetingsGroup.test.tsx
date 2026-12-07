import {renderToStaticMarkup} from 'react-dom/server'
import IdleMeetingsGroup from '../IdleMeetingsGroup'

const PAGES_DETAILS_TRIANGLE = '<path d="m10 17 5-5-5-5z"></path>'

const renderToggle = (isExpanded: boolean) => {
  const markup = renderToStaticMarkup(
    <IdleMeetingsGroup
      group={{key: 'oneToThreeMonths', label: '1 to 3 months', meetings: [], summary: ''}}
      pickedIds={new Set()}
      isLocked={false}
      isExpanded={isExpanded}
      onToggleExpanded={() => {}}
      onSetPicked={() => {}}
    />
  )
  const toggleStart = markup.lastIndexOf('<button', markup.indexOf('aria-expanded'))
  return markup.slice(toggleStart, markup.indexOf('</button>', toggleStart))
}

test('a collapsed group points its triangle right, like a closed Pages toggle', () => {
  const toggle = renderToggle(false)
  expect(toggle).toContain('aria-expanded="false"')
  expect(toggle).toContain(PAGES_DETAILS_TRIANGLE)
  expect(toggle).not.toContain('rotate-90')
})

test('an expanded group turns the same triangle down, like an open Pages toggle', () => {
  const toggle = renderToggle(true)
  expect(toggle).toContain('aria-expanded="true"')
  expect(toggle).toContain(PAGES_DETAILS_TRIANGLE)
  expect(toggle).toContain('rotate-90')
})
