const getSupportThreadTitle = (staffName: string | null) =>
  staffName ? `${staffName} · Parabol Support` : 'Parabol Support'

export default getSupportThreadTitle
