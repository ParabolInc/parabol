export default function isDomainJoinRequestExpired(
  request: {expiresAt: Date | null},
  now = new Date()
) {
  return !request.expiresAt || request.expiresAt <= now
}
