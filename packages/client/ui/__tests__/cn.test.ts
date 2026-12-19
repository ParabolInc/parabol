import {cn} from '../cn'

describe('cn', () => {
  it('lets a caller z-index replace a named z-index token', () => {
    expect(cn('z-menu', 'z-50')).toBe('z-50')
    expect(cn('z-10', 'z-menu')).toBe('z-menu')
    expect(cn('z-dialog', 'z-tooltip')).toBe('z-tooltip')
  })
})
