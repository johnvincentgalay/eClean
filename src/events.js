// Fictional examples only. Live data is not connected in milestone 1.
export const categories = ['Cleanup drive', 'Tree planting', 'Recycling campaign', 'Other environmental activity']
export const events = [
  { id: 'demo-coast', title: 'Coastal cleanup', category: categories[0], location: 'Barangay Saray', organizer: 'Example community group', description: 'Collect ordinary litter from a designated safe shoreline area.' },
  { id: 'demo-trees', title: 'Community tree planting', category: categories[1], location: 'Iligan City', organizer: 'Example student organization', description: 'Plant suitable trees at an authorized site with organizer supervision.' },
  { id: 'demo-recycle', title: 'Community recycling day', category: categories[2], location: 'Iligan City', organizer: 'Example environmental organization', description: 'Learn segregation and bring accepted recyclable materials.' }
]
export function filterEvents(items, query = '', category = 'All activities') {
  const needle = query.trim().toLowerCase()
  return items.filter(event => (category === 'All activities' || event.category === category) &&
    [event.title, event.category, event.location, event.organizer, event.description].some(value => value.toLowerCase().includes(needle)))
}
