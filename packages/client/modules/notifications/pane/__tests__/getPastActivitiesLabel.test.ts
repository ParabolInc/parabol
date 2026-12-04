import getPastActivitiesLabel from '../getPastActivitiesLabel'

test.each([
  {completedMeetingsCount: 12, organizationName: 'Acme', label: 'Acme · 12 past activities'},
  {completedMeetingsCount: 1, organizationName: 'Acme', label: 'Acme · 1 past activity'},
  {completedMeetingsCount: 0, organizationName: 'Acme', label: 'Acme · 0 past activities'},
  {completedMeetingsCount: 3, organizationName: null, label: '3 past activities'}
])(
  'reads $label for $completedMeetingsCount activities in $organizationName',
  ({completedMeetingsCount, organizationName, label}) => {
    expect(getPastActivitiesLabel(completedMeetingsCount, organizationName)).toBe(label)
  }
)
