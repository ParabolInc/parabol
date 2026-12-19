const SCALE_STARTS = [0, 1]
const MAX_SCALE_END = 10

const isScalePoll = (titles: readonly string[]): boolean => {
  const scaleStart = Number(titles[0])
  if (titles.length < 2 || !SCALE_STARTS.includes(scaleStart)) return false
  if (scaleStart + titles.length - 1 > MAX_SCALE_END) return false
  return titles.every((title, index) => title === String(scaleStart + index))
}

export default isScalePoll
