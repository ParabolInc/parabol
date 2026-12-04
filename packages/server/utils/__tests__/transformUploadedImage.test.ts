import transformUploadedImage from '../transformUploadedImage'

const deferred = () => {
  let resolve!: () => void
  const promise = new Promise<void>((r) => {
    resolve = r
  })
  return {promise, resolve}
}

test('runs one image transform at a time, in the order they arrive', async () => {
  const events: string[] = []
  const firstCanFinish = deferred()
  const first = transformUploadedImage(async () => {
    events.push('first start')
    await firstCanFinish.promise
    events.push('first end')
    return 'first'
  })
  const second = transformUploadedImage(async () => {
    events.push('second start')
    return 'second'
  })
  // let any eagerly scheduled work run before the first transform is allowed to finish
  await new Promise((r) => setTimeout(r, 10))
  expect(events).toEqual(['first start'])
  firstCanFinish.resolve()
  await expect(Promise.all([first, second])).resolves.toEqual(['first', 'second'])
  expect(events).toEqual(['first start', 'first end', 'second start'])
})

test('a transform that fails is bad input and does not hold up the next one', async () => {
  const failed = transformUploadedImage(async () => {
    throw new Error('Input buffer contains unsupported image format')
  })
  const next = transformUploadedImage(async () => 'next')
  await expect(failed).rejects.toMatchObject({
    message: "Parabol can't read that image",
    extensions: {code: 'BAD_USER_INPUT'}
  })
  await expect(next).resolves.toBe('next')
})
