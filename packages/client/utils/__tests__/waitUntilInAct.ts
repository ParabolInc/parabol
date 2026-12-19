import {act} from 'react'
import sleep from '../sleep'

const POLL_MS = 10

const waitUntilInAct = async (isReady: () => boolean, timeoutMs = 2000) => {
  for (let waitedMs = 0; !isReady(); waitedMs += POLL_MS) {
    if (waitedMs >= timeoutMs) throw new Error(`Still not ready after ${timeoutMs} ms`)
    await act(() => sleep(POLL_MS))
  }
  await act(() => sleep(0))
}

export default waitUntilInAct
