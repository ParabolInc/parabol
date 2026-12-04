import transformUploadedImage, {MAX_CONCURRENT_IMAGE_TRANSFORMS} from '../transformUploadedImage'

const deferred = () => {
  let resolve!: () => void
  const promise = new Promise<void>((r) => {
    resolve = r
  })
  return {promise, resolve}
}

// let any eagerly scheduled work run
const settle = () => new Promise((r) => setTimeout(r, 10))

test('runs at most two image transforms at a time, the rest in the order they arrive', async () => {
  expect(MAX_CONCURRENT_IMAGE_TRANSFORMS).toBe(2)
  const started: string[] = []
  const gates = {a: deferred(), b: deferred(), c: deferred(), d: deferred()}
  const results = (['a', 'b', 'c', 'd'] as const).map((name) =>
    transformUploadedImage(async () => {
      started.push(name)
      await gates[name].promise
      return name
    })
  )
  await settle()
  expect(started).toEqual(['a', 'b'])
  gates.b.resolve()
  await settle()
  expect(started).toEqual(['a', 'b', 'c'])
  gates.a.resolve()
  await settle()
  expect(started).toEqual(['a', 'b', 'c', 'd'])
  gates.c.resolve()
  gates.d.resolve()
  await expect(Promise.all(results)).resolves.toEqual(['a', 'b', 'c', 'd'])
})

test('a transform that fails is bad input and frees its slot for the next one', async () => {
  const failures = Array.from({length: MAX_CONCURRENT_IMAGE_TRANSFORMS}, () =>
    transformUploadedImage(async () => {
      throw new Error('Input buffer contains unsupported image format')
    })
  )
  const next = transformUploadedImage(async () => 'next')
  for (const failed of failures) {
    await expect(failed).rejects.toMatchObject({
      message: "Parabol can't read that image",
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  await expect(next).resolves.toBe('next')
})
