// The ten weekdays sit in two weeks with a gap between them. Anything that spans or slides across
// days is placed over the whole row with these, so it can cross columns
export const WEEK_GAP_PX = 12
export const DAY_COLUMNS_CLASS = 'grid-cols-[repeat(5,minmax(0,1fr))_12px_repeat(5,minmax(0,1fr))]'

const dayWidth = `(100% - ${WEEK_GAP_PX}px) / 10`

export const getDayLeft = (dayIdx: number) =>
  `calc(${dayWidth} * ${dayIdx} + ${dayIdx >= 5 ? WEEK_GAP_PX : 0}px)`

export const getDaySpanWidth = (firstDayIdx: number, lastDayIdx: number) =>
  `calc(${dayWidth} * ${lastDayIdx - firstDayIdx + 1} + ${firstDayIdx < 5 && lastDayIdx >= 5 ? WEEK_GAP_PX : 0}px)`

// a line of a meeting's details, tall enough to tap on a touch screen
export const CALENDAR_ROW_LEADING = 'leading-7 pointer-coarse:leading-11'

export const CALENDAR_POPOVER_CLASS =
  'z-30 max-w-[calc(100vw-32px)] rounded-lg border border-hairline bg-surface-raised text-fg-primary shadow-[var(--shadow-card-raised)] outline-hidden'

// a choice that reads as part of the sentence it sits in until it's opened. The button takes its
// font from what it sits in
export const CALENDAR_INLINE_PICK_CLASS =
  '-mx-1 inline-flex min-w-0 max-w-full cursor-pointer items-center gap-0.5 rounded-sm border-0 bg-transparent px-1 text-left text-inherit [font:inherit] outline-hidden hover:bg-surface-hover focus-visible:bg-surface-hover data-[state=open]:bg-surface-hover'
