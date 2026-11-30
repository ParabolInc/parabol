import {renderToStaticMarkup} from 'react-dom/server'
import {EMAIL_CORS_OPTIONS} from '../../../../../types/cors'
import Header from '../Header'

describe('Header', () => {
  it('gives the logo the alt text Parabol Logo', () => {
    const html = renderToStaticMarkup(
      <Header appOrigin='https://action.parabol.co' corsOptions={EMAIL_CORS_OPTIONS} />
    )
    expect(html).toContain('alt="Parabol Logo"')
    expect(html).not.toContain('Inc.')
  })
})
