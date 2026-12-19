import * as matchers from 'jest-extended'

expect.extend(matchers)

globalThis.closeTestConnections = async () => {
  const {closePg} = jest.requireActual<typeof import('../postgres/getPg')>('../postgres/getPg')
  await closePg()
}

declare global {
  var closeTestConnections: (() => Promise<void>) | undefined
}
