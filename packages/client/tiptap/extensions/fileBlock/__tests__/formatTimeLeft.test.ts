import {formatTimeLeft} from '../formatTimeLeft'

test.each([
  [0, 'A few seconds left'],
  [9.9, 'A few seconds left'],
  [10, 'About 10 seconds left'],
  [12, 'About 15 seconds left'],
  [29, 'About 30 seconds left'],
  [31, 'About 40 seconds left'],
  [49, 'About 50 seconds left'],
  [51, 'About 1 minute left'],
  [89, 'About 1 minute left'],
  [90, 'About 2 minutes left'],
  [600, 'About 10 minutes left'],
  [3540, 'About 59 minutes left'],
  [3570, 'About 1 hour left'],
  [5399, 'About 1 hour left'],
  [5400, 'About 2 hours left'],
  [7200, 'About 2 hours left']
])('%s seconds reads "%s"', (seconds, timeLeft) => {
  expect(formatTimeLeft(seconds)).toBe(timeLeft)
})
