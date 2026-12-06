import {MIN} from '../../../../utils/date/relativeDate'

const spyOnMinuteTicks = () => {
  const setIntervalSpy = jest.spyOn(window, 'setInterval')
  const minuteTicks = () =>
    setIntervalSpy.mock.calls.flatMap(([tick, delay]) =>
      delay === MIN && typeof tick === 'function' ? [tick] : []
    )
  const runMinuteTicks = () => {
    for (const tick of minuteTicks()) tick()
  }
  return {minuteTicks, runMinuteTicks, mockRestore: () => setIntervalSpy.mockRestore()}
}

export default spyOnMinuteTicks
