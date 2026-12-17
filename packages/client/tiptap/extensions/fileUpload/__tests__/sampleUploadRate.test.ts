import {getSecondsLeft, sampleUploadRate, startUploadRate} from '../sampleUploadRate'

const MB = 1_000_000

test('samples closer than a quarter second apart are skipped', () => {
  const estimate = startUploadRate(0, 0)
  expect(sampleUploadRate(estimate, 100, MB)).toBeNull()
  expect(sampleUploadRate(estimate, 250, MB)).not.toBeNull()
})

test('no time left is given until the file has been sending for a second and a half', () => {
  let estimate = startUploadRate(0, 0)
  for (let now = 250; now < 1500; now += 250) {
    estimate = sampleUploadRate(estimate, now, (now / 1000) * MB)!
    expect(getSecondsLeft(estimate, (now / 1000) * MB, 10 * MB)).toBeNull()
  }
  estimate = sampleUploadRate(estimate, 1500, 1.5 * MB)!
  expect(getSecondsLeft(estimate, 1.5 * MB, 10 * MB)).toBeCloseTo(8.5)
})

test('a steady rate gives a steady estimate, and one slow sample only nudges it', () => {
  let estimate = startUploadRate(0, 0)
  for (let now = 250; now <= 2000; now += 250) {
    estimate = sampleUploadRate(estimate, now, (now / 1000) * MB)!
  }
  expect(getSecondsLeft(estimate, 2 * MB, 12 * MB)).toBeCloseTo(10)
  estimate = sampleUploadRate(estimate, 2250, 2 * MB)!
  const secondsLeft = getSecondsLeft(estimate, 2 * MB, 12 * MB)!
  expect(secondsLeft).toBeGreaterThan(10)
  expect(secondsLeft).toBeLessThan(13)
})

test('a stalled upload with no rate yet gives no estimate', () => {
  let estimate = startUploadRate(0, 0)
  for (let now = 250; now <= 2000; now += 250) {
    estimate = sampleUploadRate(estimate, now, 0)!
  }
  expect(getSecondsLeft(estimate, 0, 10 * MB)).toBeNull()
})
