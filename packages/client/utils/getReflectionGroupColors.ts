const MAX_GROUP_COLORS = 3

const getReflectionGroupColors = (reflectionColors: readonly string[]) => {
  const countByColor = new Map<string, number>()
  reflectionColors.forEach((color) => {
    countByColor.set(color, (countByColor.get(color) ?? 0) + 1)
  })
  return [...countByColor.keys()]
    .sort((a, b) => countByColor.get(b)! - countByColor.get(a)!)
    .slice(0, MAX_GROUP_COLORS)
}

export default getReflectionGroupColors
