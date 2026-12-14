// Fictional examples are used only when no Supabase configuration exists.
export const categories = ['Cleanup drive', 'Tree planting', 'Recycling campaign', 'Other environmental activity']
const examples = [
  { id: 'demo-coast', title: 'Coastal cleanup', category: categories[0], location: 'Barangay Saray', organizer: 'Example community group', description: 'Collect ordinary litter from a designated safe shoreline area.' },
  { id: 'demo-trees', title: 'Community tree planting', category: categories[1], location: 'Iligan City', organizer: 'Example student organization', description: 'Plant suitable trees at an authorized site with organizer supervision.' },
  { id: 'demo-recycle', title: 'Community recycling day', category: categories[2], location: 'Iligan City', organizer: 'Example environmental organization', description: 'Learn segregation and bring accepted recyclable materials.' }
]
export const events = examples.map((example, index) => {
  const start = new Date()
  start.setUTCHours(0, 0, 0, 0)
  start.setUTCDate(start.getUTCDate() + 7 * (index + 1))
  return {
    ...example,
    starts_at: start.toISOString(), ends_at: new Date(+start + 7200000).toISOString(),
    capacity: [24, 30, 18][index],
    supplies: ['Gloves, litter pickers and bags', 'Seedlings, hand tools and gloves', 'Labeled bins and sorting guides'][index],
    participant_instructions: 'Wear closed shoes and bring water. Meet the supervisor at the welcome desk. Adults only for this sample event.',
    safety_plan: 'A supervisor gives a briefing and identifies the first aid station. Postpone in unsafe weather.',
    waste_handover_plan: ['Separate ordinary litter for the designated collector.', 'Return unused seedlings and trays to the nursery.', 'Pass accepted materials to the recycling partner.'][index]
  }
})

export function filterEvents(items, query = '', category = 'All activities') {
  const needle = query.trim().toLowerCase()
  return items.filter(event => (category === 'All activities' || event.category === category) &&
    [event.title, event.category, event.location, event.organizer, event.description].some(value => value.toLowerCase().includes(needle)))
}
