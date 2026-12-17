export type ParabolSignInResult = 'connected' | 'failed' | 'cancelled' | 'blocked'

const openParabolSignIn = (startUrl: string) => {
  const popup = window.open(startUrl, 'parabol-oauth', 'width=600,height=750')
  return new Promise<ParabolSignInResult>((resolve) => {
    if (!popup) {
      resolve('blocked')
      return
    }
    const finish = (result: ParabolSignInResult) => {
      window.removeEventListener('message', onMessage)
      window.clearInterval(closedPoll)
      resolve(result)
    }
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.data?.type !== 'parabol-oauth') return
      finish(event.data.ok === true ? 'connected' : 'failed')
    }
    const closedPoll = window.setInterval(() => {
      if (popup.closed) finish('cancelled')
    }, 500)
    window.addEventListener('message', onMessage)
  })
}

export default openParabolSignIn
