import keepNotificationsArrival from '../keepNotificationsArrival'

test('the first refinement keeps the entry’s own key', () => {
  expect(keepNotificationsArrival({__TSR_key: 'k1', __TSR_index: 0})).toEqual({
    notificationsArrivalKey: 'k1'
  })
})

test('later refinements keep the first key', () => {
  expect(
    keepNotificationsArrival({__TSR_key: 'k2', __TSR_index: 0, notificationsArrivalKey: 'k1'})
  ).toEqual({notificationsArrivalKey: 'k1'})
})
