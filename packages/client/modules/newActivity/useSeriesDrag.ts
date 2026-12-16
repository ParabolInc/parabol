import dayjs, {type Dayjs} from 'dayjs'
import {type PointerEvent as ReactPointerEvent, useRef, useState} from 'react'
import {CALENDAR_HOUR_HEIGHT} from './meetingCalendarDays'
import type {CalendarEvent} from './meetingCalendarEvents'
import {canMoveSeriesDay} from './moveSeriesRule'

export interface SeriesMove {
  event: CalendarEvent
  start: Dayjs
  isDropped: boolean
}

const DRAG_THRESHOLD_PX = 4
const SNAP_MINUTES = 15

const findGridTime = (x: number, y: number) => {
  const dayColumn = document
    .elementsFromPoint(x, y)
    .find(
      (element): element is HTMLElement =>
        element instanceof HTMLElement && !!element.dataset.calendarDay
    )
  if (!dayColumn) return null
  const startHour = Number(dayColumn.dataset.startHour)
  const offsetY = y - dayColumn.getBoundingClientRect().top
  return {
    day: dayjs(dayColumn.dataset.calendarDay),
    minutes: startHour * 60 + (offsetY / CALENDAR_HOUR_HEIGHT) * 60
  }
}

const useSeriesDrag = (now: Dayjs) => {
  const [move, setMove] = useState<SeriesMove | null>(null)
  const isDragClickRef = useRef(false)
  const startDrag = (event: CalendarEvent, e: ReactPointerEvent<HTMLElement>) => {
    const {series} = event
    if (!series?.canAdmin || e.button !== 0 || e.pointerType === 'touch') return
    const origin = findGridTime(e.clientX, e.clientY)
    if (!origin) return
    const grabMinutes = origin.minutes - (event.start.hour() * 60 + event.start.minute())
    const canMoveDay = canMoveSeriesDay(series.recurrenceRule)
    const {clientX: startX, clientY: startY} = e
    let isDragging = false
    let latestStart: Dayjs | null = null
    const onMove = (moveEvent: PointerEvent) => {
      const distance = Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY)
      if (!isDragging && distance < DRAG_THRESHOLD_PX) return
      isDragging = true
      const target = findGridTime(moveEvent.clientX, moveEvent.clientY)
      if (!target) return
      const day = canMoveDay ? target.day : event.start.startOf('day')
      const snappedMinutes =
        Math.round((target.minutes - grabMinutes) / SNAP_MINUTES) * SNAP_MINUTES
      const minutes = Math.min(Math.max(snappedMinutes, 0), 24 * 60 - SNAP_MINUTES)
      latestStart = day.startOf('day').add(minutes, 'minute')
      setMove({event, start: latestStart, isDropped: false})
    }
    const stopListening = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('keydown', onKeyDown)
    }
    const onUp = () => {
      stopListening()
      if (!isDragging) return
      // the click that ends a drag lands in this same task, so it's told apart until the next
      isDragClickRef.current = true
      setTimeout(() => {
        isDragClickRef.current = false
      })
      const droppedStart = latestStart
      const isMoved =
        !!droppedStart && !droppedStart.isSame(event.start) && droppedStart.isAfter(now)
      setMove(isMoved && droppedStart ? {event, start: droppedStart, isDropped: true} : null)
    }
    const onKeyDown = (keyEvent: KeyboardEvent) => {
      if (keyEvent.key !== 'Escape') return
      stopListening()
      setMove(null)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('keydown', onKeyDown)
  }
  return {
    move,
    startDrag,
    isDragClick: () => isDragClickRef.current,
    cancelMove: () => setMove(null)
  }
}

export default useSeriesDrag
