import {cn} from '../cn'

test('a menu can override its default layer without losing responsive styles', () => {
  expect(cn('z-menu md:z-40', 'z-50')).toBe('md:z-40 z-50')
  expect(cn('z-10', 'z-menu')).toBe('z-menu')
  expect(cn('z-dialog', 'z-tooltip')).toBe('z-tooltip')
})
