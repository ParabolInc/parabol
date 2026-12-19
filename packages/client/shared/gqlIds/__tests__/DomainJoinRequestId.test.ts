import DomainJoinRequestId from '../DomainJoinRequestId'

describe('DomainJoinRequestId', () => {
  it('round-trips join and split', () => {
    expect(DomainJoinRequestId.split(DomainJoinRequestId.join(42))).toBe(42)
  })

  it('splits an id that is not base64 to NaN instead of throwing', () => {
    expect(DomainJoinRequestId.split('probe')).toBeNaN()
  })
})
