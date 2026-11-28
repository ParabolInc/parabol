import {renderToStaticMarkup} from 'react-dom/server'
import EmailFooter from '../EmailFooter'

describe('EmailFooter', () => {
  const html = renderToStaticMarkup(<EmailFooter />)

  it('opens the address block with Parabol, then the unchanged address', () => {
    const addressLines = [
      'Parabol',
      '1111 6th Ave., Ste 550',
      'PMB 73201',
      'San Diego, CA 92101',
      'United States'
    ]
    expect(html).toContain(`>${addressLines.join('<br/>')}<br/>`)
  })

  it('ends with the year and Parabol', () => {
    expect(html).toContain(`©${new Date().getFullYear()} Parabol</div>`)
  })

  it('never says Inc.', () => {
    expect(html).not.toContain('Inc.')
  })
})
