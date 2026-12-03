export default function formatCardLast4(last4: number) {
  return String(last4).padStart(4, '0')
}
