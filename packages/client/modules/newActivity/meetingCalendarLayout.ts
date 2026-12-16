// The ten weekdays sit in two weeks with a gap between them. Anything that spans or slides across
// days is placed over the whole row with these, so it can cross columns
export const WEEK_GAP_PX = 12
export const DAY_COLUMNS_CLASS = 'grid-cols-[repeat(5,minmax(0,1fr))_12px_repeat(5,minmax(0,1fr))]'

const dayWidth = `(100% - ${WEEK_GAP_PX}px) / 10`

export const getDayLeft = (dayIdx: number) =>
  `calc(${dayWidth} * ${dayIdx} + ${dayIdx >= 5 ? WEEK_GAP_PX : 0}px)`

export const getDaySpanWidth = (firstDayIdx: number, lastDayIdx: number) =>
  `calc(${dayWidth} * ${lastDayIdx - firstDayIdx + 1} + ${firstDayIdx < 5 && lastDayIdx >= 5 ? WEEK_GAP_PX : 0}px)`

export const CALENDAR_POPOVER_CLASS =
  'z-30 rounded-lg border border-hairline bg-surface-raised text-fg-primary shadow-[var(--shadow-card-raised)] outline-hidden'
