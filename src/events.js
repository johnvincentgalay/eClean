import { manilaInstant } from './event-time.js'

export const categories = ['Cleanup drive', 'Tree planting', 'Recycling campaign', 'Other environmental activity']

// Read-only directory for an unconfigured build. Never append these to a
// connected directory or substitute them for a failed request.
const activities = [
  {
    id: 'saray-shoreline', category: categories[0], title: 'Coastal cleanup in Saray',
    location: 'Barangay Saray, covered court entrance', organizer: 'Shoreline Neighbors',
    day: 0, time: '06:30', minutes: 150, capacity: 32,
    description: 'Work in pairs to clear wrappers and plastic bottles along the marked shoreline path. A small team will count the most common items.',
    supplies: 'Gloves, grabbers and sacks are provided. Bring water and wear closed shoes.',
    participant_instructions: 'Check in at the court before the morning briefing. Choose a collecting or counting shift.',
    safety_plan: 'Stay on the dry path with your team leader. The walk will be postponed if the tide reaches the path.',
    waste_handover_plan: 'Sort bottles and cans separately. Leave tied sacks at the staffed collection point.'
  },
  {
    id: 'palao-recycling', category: categories[2], title: 'Paper and plastic drop-off',
    location: 'Pala-o, community hall courtyard', organizer: 'Second Use Collective',
    day: 1, time: '09:00', minutes: 180, capacity: 18,
    description: 'Help neighbors sort clean bottles, cardboard and old notebooks. Record the weight of each batch before pickup.',
    supplies: 'Sorting bins, gloves and weighing scales are provided.',
    participant_instructions: 'Bring dry paper or rinsed PET bottles. Remove private pages and labels before drop-off.',
    safety_plan: 'Use the marked drop-off lane. A coordinator will handle large bundles and turn away unsafe materials.',
    waste_handover_plan: 'Bundle cardboard separately and turn over the sorted loads to the recycling team.'
  },
  {
    id: 'tibanga-trees', category: categories[1], title: 'Community tree planting in Tibanga',
    location: 'Tibanga, Iligan City · garden gate', organizer: 'Green Canopy Circle',
    day: 7, time: '07:00', minutes: 150, capacity: 24,
    description: 'Plant native seedlings along the garden boundary. Each team will label its trees and choose a date to come back and water them.',
    supplies: 'Seedlings, hand tools and gloves are provided. Bring a hat and water.',
    participant_instructions: 'Join the planting briefing at the gate, then collect your assigned seedlings.',
    safety_plan: 'Use hand tools under supervision and stay within the planting beds. Shaded rest stations are available.',
    waste_handover_plan: 'Return unused seedlings and trays to the nursery. The garden team will coordinate weekly watering.'
  },
  {
    id: 'hinaplanon-compost', category: categories[3], title: 'Kitchen scrap composting workshop',
    location: 'Hinaplanon, garden pavilion', organizer: 'Backyard Growers Circle',
    day: 8, time: '14:00', minutes: 90, capacity: 16,
    description: 'Build a small compost bin for a shared yard. Practice layering dry leaves and vegetable scraps and learn how to check moisture.',
    supplies: 'Bins, scoops and dry leaves are provided. Bring a notebook.',
    participant_instructions: 'Meet at the pavilion tables. Choose a seated or standing work station.',
    safety_plan: 'The facilitator will prepare the materials and supervise the activity. Wash hands at the exit station.',
    waste_handover_plan: 'The garden team will maintain the bins and use the finished compost in the planting beds.'
  },
  {
    id: 'dalipuga-walk', category: categories[0], title: 'Dalipuga neighborhood cleanup',
    location: 'Dalipuga, covered court lobby', organizer: 'Clean Streets Crew',
    day: 14, time: '07:30', minutes: 120, capacity: 28,
    description: 'Clear litter from pedestrian paths around the court and map spots that need more bins.',
    supplies: 'Litter pickers, gloves and route maps are provided. Bring a refillable water bottle.',
    participant_instructions: 'Collect a route card at the lobby. Return to the court for the final count.',
    safety_plan: 'Stay on marked pedestrian paths with your group. The route excludes roads, drains and construction areas.',
    waste_handover_plan: 'Bring sorted sacks to the court for weighing and collection by the pickup team.'
  },
  {
    id: 'tambacan-reuse', category: categories[2], title: 'School supplies reuse day',
    location: 'Tambacan, community reading room', organizer: 'Second Use Collective',
    day: 15, time: '10:00', minutes: 120, capacity: 20,
    description: 'Turn unused notebook pages into scratch pads and sort reusable folders for the community reading room.',
    supplies: 'Clips, paper bands, labels and sorting trays are provided.',
    participant_instructions: 'Bring clean folders and blank paper. Remove names and written pages at home.',
    safety_plan: 'Work at the assigned tables. The session leader handles cutting tools and keeps the walkways clear.',
    waste_handover_plan: 'Leave finished pads at the reading desk. Bundle paper offcuts for recycling.'
  }
]

// Anchor the schedule to Saturdays in Manila so dates stay put throughout the week.
const saturday = new Date(Date.now() + 8 * 3600000)
saturday.setUTCDate(saturday.getUTCDate() + 6 - saturday.getUTCDay() + 7)
export const events = activities.map(({ day, time, minutes, ...event }) => {
  const date = new Date(+saturday + day * 86400000).toISOString().slice(0, 10)
  const start = manilaInstant(date + 'T' + time)
  return {
    ...event, starts_at: start, ends_at: new Date(Date.parse(start) + minutes * 60000).toISOString(),
    lifecycle_status: 'scheduled'
  }
})

export function filterEvents(items, query = '', category = 'All activities') {
  const needle = query.trim().toLowerCase()
  return items.filter(event => (category === 'All activities' || event.category === category) &&
    [event.title, event.category, event.location, event.organizer, event.description].some(value => value.toLowerCase().includes(needle)))
}
