const isScalePoll = (titles: readonly string[]): boolean =>
  titles.length >= 2 && titles.every((title) => /^\d+$/.test(title))

export default isScalePoll
