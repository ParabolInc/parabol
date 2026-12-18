import {act} from 'react'

const settleUntil = async (isDone: () => boolean, timeoutMs = 2000) => {
  const deadline = performance.now() + timeoutMs
  while (!isDone() && performance.now() < deadline) {
    await act(() => new Promise<void>((resolve) => setTimeout(resolve)))
  }
}

export default settleUntil
