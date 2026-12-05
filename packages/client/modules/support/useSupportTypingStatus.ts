import {useEffect, useRef} from 'react'
import useEventCallback from '../../hooks/useEventCallback'
import useSetSupportTypingMutation from '../../mutations/useSetSupportTypingMutation'
import SUPPORT_TYPING_TTL from '../../shared/SUPPORT_TYPING_TTL'

interface SupportTypingState {
  isTyping: boolean
  isInternal: boolean
}

const notTyping: SupportTypingState = {isTyping: false, isInternal: false}

const isSameTyping = (typing: SupportTypingState, otherTyping: SupportTypingState) =>
  typing.isTyping === otherTyping.isTyping && typing.isInternal === otherTyping.isInternal

const useSupportTypingStatus = (threadId: string, isInternal: boolean) => {
  const [execute] = useSetSupportTypingMutation()
  const wantedTypingRef = useRef(notTyping)
  const sentTypingRef = useRef(notTyping)
  const isSendingRef = useRef(false)
  const isRenewalDueRef = useRef(false)
  const renewalTimerRef = useRef<ReturnType<typeof setInterval>>(undefined)

  const sendLatestTyping = useEventCallback(() => {
    const wantedTyping = wantedTypingRef.current
    const isRenewal = isRenewalDueRef.current && wantedTyping.isTyping
    if (isSendingRef.current) return
    if (!isRenewal && isSameTyping(wantedTyping, sentTypingRef.current)) return
    isRenewalDueRef.current = false
    isSendingRef.current = true
    sentTypingRef.current = wantedTyping
    const onSettled = () => {
      isSendingRef.current = false
      sendLatestTyping()
    }
    execute({variables: {threadId, ...wantedTyping}, onCompleted: onSettled, onError: onSettled})
  })

  useEffect(() => {
    if (!wantedTypingRef.current.isTyping) return
    wantedTypingRef.current = {isTyping: true, isInternal}
    sendLatestTyping()
  }, [isInternal, sendLatestTyping])

  useEffect(() => () => clearInterval(renewalTimerRef.current), [])

  return useEventCallback((isTyping: boolean) => {
    clearInterval(renewalTimerRef.current)
    isRenewalDueRef.current = false
    if (isTyping) {
      renewalTimerRef.current = setInterval(() => {
        isRenewalDueRef.current = true
        sendLatestTyping()
      }, SUPPORT_TYPING_TTL / 2)
    }
    wantedTypingRef.current = {isTyping, isInternal: isTyping && isInternal}
    sendLatestTyping()
  })
}

export default useSupportTypingStatus
