import type {HttpRequest, HttpResponse} from 'uWebSockets.js'
import ms from 'ms'
import isLoopbackHostname from '../../client/utils/isLoopbackHostname'
import appOrigin from '../appOrigin'
import {Logger} from './Logger'

const LOG_INTERVAL = ms('1m')
const appHost = URL.parse(appOrigin)?.host
let lastLoggedAt = 0

const isCrossOrigin = (req: HttpRequest) => {
  // a browser set up not to send Origin still sends this
  const fetchSite = req.getHeader('sec-fetch-site')
  if (fetchSite === 'same-site' || fetchSite === 'cross-site') return true
  // our pages only use fetch and websockets. The browser compares the real addresses before it says same-origin,
  // so this allows a page at an address other than HOST even when a proxy rewrites Host
  const isFetchOrSocket = ['cors', 'websocket'].includes(req.getHeader('sec-fetch-mode'))
  if (fetchSite === 'same-origin' && isFetchOrSocket) return false
  // other browsers send an Origin with every POST and websocket handshake, while servers and scripts don't
  const origin = req.getHeader('origin')
  if (!origin) return false
  const originURL = URL.parse(origin)
  if (!originURL) return true
  const {protocol, hostname, host} = originURL
  // the session cookie is Secure, so over http nobody can sign in except on a loopback address
  if (protocol !== 'https:' && !isLoopbackHostname(hostname)) return true
  // appHost covers a proxy that rewrites the Host header
  return host !== req.getHeader('host') && host !== appHost
}

// A browser attaches the session cookie by itself, so the cookie can't show that one of our own pages sent the request
const rejectCrossOriginRequest = (res: HttpResponse, req: HttpRequest) => {
  if (!isCrossOrigin(req)) return false
  const now = Date.now()
  // each server logs at most one line a minute, so no client can flood the logs
  if (now - lastLoggedAt >= LOG_INTERVAL) {
    lastLoggedAt = now
    Logger.warn(
      "Refused a request from another origin. If that's Parabol's own address, it needs https, and either HOST has to match it, including any port, or the proxy has to pass on the browser's Host header",
      {
        extras: {
          origin: req.getHeader('origin'),
          host: req.getHeader('host'),
          secFetchSite: req.getHeader('sec-fetch-site')
        }
      }
    )
  }
  res.writeStatus('403 Forbidden').end()
  return true
}

export default rejectCrossOriginRequest
