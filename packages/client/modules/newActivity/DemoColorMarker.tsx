interface Props {
  colors: readonly string[]
}

// GroupColorMarker's wedges: each prompt in a group gets a slice of the visible quarter
const toWedges = (colors: readonly string[]) => {
  if (colors.length < 2) return colors[0]
  const wedge = 90 / colors.length
  const stops = colors.map((color, idx) => `${color} ${idx * wedge}deg ${(idx + 1) * wedge}deg`)
  return `conic-gradient(from 90deg, ${stops.join(', ')}, ${colors.at(-1)} 90deg)`
}

// the quarter disc in the corner of a card or group
const DemoColorMarker = ({colors}: Props) => (
  <span className='absolute top-0 left-0 z-4 size-4 overflow-hidden rounded-tl'>
    <span
      className='-top-4 -left-4 absolute size-8 rounded-full'
      style={{background: toWedges(colors)}}
    />
  </span>
)

export default DemoColorMarker
