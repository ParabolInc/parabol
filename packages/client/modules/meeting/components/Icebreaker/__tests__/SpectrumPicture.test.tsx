import {renderToStaticMarkup} from 'react-dom/server'
import SpectrumPicture from '../SpectrumPicture'

const renderSpectrum = (artworkKey: string) =>
  renderToStaticMarkup(
    <SpectrumPicture
      spectrum={{
        artworkKey,
        start: {label: 'Quiet', description: 'Reading a book'},
        end: {label: 'Loud', description: 'At a concert'}
      }}
      markers={[]}
      viewerId='viewer'
    />
  )

it('uses the matching artwork when the client knows it', () => {
  expect(renderSpectrum('noise')).toContain('noise.svg')
})

it('keeps both endpoints when a newer server sends unfamiliar artwork', () => {
  const html = renderSpectrum('new-scene')
  expect(html).not.toContain('<img')
  expect(html).toContain('From Quiet to Loud')
  expect(html).toContain('Reading a book')
  expect(html).toContain('At a concert')
})
