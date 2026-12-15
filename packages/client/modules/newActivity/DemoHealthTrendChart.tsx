interface Props {
  scores: readonly number[]
}

const TENSION = 0.3
const LOWEST_SCORE = 1

type Point = {x: number; y: number}

// chart.js' splineCurve: each point's control points lean along the line between its neighbours
const getCurvePath = (points: readonly Point[]) => {
  const controlsOf = (idx: number) => {
    const point = points[idx]!
    const previous = points[idx - 1] ?? point
    const next = points[idx + 1] ?? point
    const toPrevious = Math.hypot(point.x - previous.x, point.y - previous.y)
    const toNext = Math.hypot(next.x - point.x, next.y - point.y)
    const total = toPrevious + toNext || 1
    const before = (TENSION * toPrevious) / total
    const after = (TENSION * toNext) / total
    return {
      before: {
        x: point.x - before * (next.x - previous.x),
        y: point.y - before * (next.y - previous.y)
      },
      after: {
        x: point.x + after * (next.x - previous.x),
        y: point.y + after * (next.y - previous.y)
      }
    }
  }
  return points.reduce((path, point, idx) => {
    if (idx === 0) return `M${point.x},${point.y}`
    const {after} = controlsOf(idx - 1)
    const {before} = controlsOf(idx)
    return `${path} C${after.x},${after.y} ${before.x},${before.y} ${point.x},${point.y}`
  }, '')
}

// production's TeamHealthTrendChart, drawn without chart.js
const DemoHealthTrendChart = ({scores}: Props) => {
  const highestScore = Math.ceil(Math.max(...scores, LOWEST_SCORE + 1))
  const points = scores.map((score, idx) => ({
    x: scores.length > 1 ? (idx / (scores.length - 1)) * 100 : 50,
    y: (1 - (score - LOWEST_SCORE) / (highestScore - LOWEST_SCORE)) * 100
  }))
  return (
    <div className='relative mt-2 h-20'>
      <div className='absolute inset-2'>
        <svg
          className='absolute inset-0 size-full overflow-visible'
          viewBox='0 0 100 100'
          preserveAspectRatio='none'
        >
          <path
            d={getCurvePath(points)}
            className='fill-none stroke-2 stroke-grape-500 [vector-effect:non-scaling-stroke]'
          />
        </svg>
        {points.map(({x, y}) => (
          <span
            key={x}
            className='-translate-x-1/2 -translate-y-1/2 absolute size-[7px] rounded-full bg-grape-500'
            style={{left: `${x}%`, top: `${y}%`}}
          />
        ))}
      </div>
    </div>
  )
}

export default DemoHealthTrendChart
