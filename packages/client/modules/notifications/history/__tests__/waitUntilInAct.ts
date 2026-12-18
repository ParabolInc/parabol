import {act} from 'react'
import sleep from '../../../../utils/sleep'

const POLL_MS = 10

// Radix menus, tooltips and focus scopes settle over a chain of timers and frames, so a fixed sleep can end too early under load
const waitUntilInAct = async (isReady: () => boolean, timeoutMs = 2000) => {
  for (let waitedMs = 0; !isReady(); waitedMs += POLL_MS) {
    if (waitedMs >= timeoutMs) throw new Error(`Still not ready after ${timeoutMs} ms`)
    await act(() => sleep(POLL_MS))
  }
  await act(() => sleep(0))
}

export default waitUntilInAct
