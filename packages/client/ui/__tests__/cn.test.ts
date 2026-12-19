import fs from 'fs'
import path from 'path'
import {cn} from '../cn'

const globalCss = fs.readFileSync(path.join(__dirname, '../../styles/theme/global.css'), 'utf8')
const zLayerNames = [...globalCss.matchAll(/^@utility z-([\w-]+)\s*\{/gm)].map(([, name]) => name)

describe('cn', () => {
  it('finds the z layers in global.css', () => {
    expect(zLayerNames).toContain('menu')
  })

  it.each(zLayerNames)('lets a caller z-index replace the z-%s layer', (name) => {
    expect(cn(`z-${name}`, 'z-50')).toBe('z-50')
  })

  it('lets a named layer replace a numeric z-index', () => {
    expect(cn('z-10', 'z-menu')).toBe('z-menu')
    expect(cn('z-dialog', 'z-tooltip')).toBe('z-tooltip')
  })
})
