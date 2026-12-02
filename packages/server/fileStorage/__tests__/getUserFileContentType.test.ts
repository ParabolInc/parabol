import getUserFileContentType from '../getUserFileContentType'

const GENERIC_TYPE = 'application/octet-stream'

test.each([
  'page.html',
  'page.htm',
  'PAGE.HTML',
  'page.xhtml',
  'data.xml',
  'style.xsl',
  'feed.atom',
  'map.kml',
  'drawing.svg',
  'drawing.svgz',
  'script.js',
  'script.mjs',
  'script.es'
])('%s can be a page or script, so it gets the generic type', (filename) => {
  expect(getUserFileContentType(`Page/1/assets/${filename}`)).toBe(GENERIC_TYPE)
})

test.each([
  ['photo.png', 'image/png'],
  ['photo.avif', 'image/avif'],
  ['photo.jpeg', 'image/jpeg'],
  ['photo.webp', 'image/webp'],
  ['report.pdf', 'application/pdf'],
  ['notes.txt', 'text/plain'],
  ['numbers.csv', 'text/csv'],
  ['report.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  ['data.wbxml', 'application/vnd.wap.wbxml'],
  ['schema.dtd', 'application/xml-dtd']
])('%s keeps its type', (filename, contentType) => {
  expect(getUserFileContentType(`Page/1/assets/${filename}`)).toBe(contentType)
})

test.each(['file.unknown', 'file'])(
  '%s has no known type, so it gets the generic type',
  (filename) => {
    expect(getUserFileContentType(`Page/1/assets/${filename}`)).toBe(GENERIC_TYPE)
  }
)

test.each([
  ['Organization/aGhostOrg/template/retro.svg', 'image/svg+xml'],
  ['Organization/aGhostOrg/assets/retro.svg', GENERIC_TYPE],
  ['Organization/org1/template/retro.svg', GENERIC_TYPE],
  ['Organization/org1/idpMetadata/saml1.xml', GENERIC_TYPE]
])("only Parabol's own illustrations keep a page type: %s", (partialPath, contentType) => {
  expect(getUserFileContentType(partialPath)).toBe(contentType)
})
