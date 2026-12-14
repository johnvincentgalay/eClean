export const readinessChecks = [
  {
    name: 'site_safety',
    section: 'safety',
    label: 'I checked the site from a safe, permitted access point. Volunteers will not enter drains, canals, waterways, culverts, floodwater, unstable banks or restricted areas.',
    record: 'The site was checked from a safe access point. Volunteers will not enter waterways, drains, culverts, floodwater, unstable banks or restricted areas.'
  },
  {
    name: 'weather_supervision',
    section: 'safety',
    label: 'I will check weather and site conditions before the activity, postpone or cancel if unsafe, and assign a responsible supervisor.',
    record: 'Weather and site conditions will be checked before the activity. Unsafe activities will be postponed or canceled, and a responsible supervisor is assigned.'
  },
  {
    name: 'ppe_supplies',
    section: 'safety',
    label: 'Appropriate protective equipment and supplies will be available, and volunteers will receive safety instructions before starting.',
    record: 'Appropriate protective equipment and supplies are arranged, and volunteers will receive safety instructions before starting.'
  },
  {
    name: 'hazard_response',
    section: 'safety',
    label: 'Volunteers will not touch or collect medical waste, chemicals, unknown liquids or powders, batteries, sharp dangerous objects or other potentially hazardous waste. These will be referred to barangay/city authorities or trained personnel.',
    record: 'Volunteers will not handle medical, chemical, unknown, battery, sharp or other potentially hazardous waste. These hazards will be referred to barangay/city authorities or trained personnel.'
  },
  {
    name: 'waste_segregation_handover',
    section: 'waste',
    label: 'I planned waste segregation and confirmed a responsible collection service or authorized handover point, consistent with local arrangements.',
    record: 'Waste segregation and handover with a responsible collection service or authorized point are arranged, consistent with local arrangements.'
  }
]

const materials = {
  'Tree planting': {
    label: 'I planned for safe tool use, seedling care and removal of any packaging or leftover materials.',
    record: 'Safe tool use, seedling care and removal of any leftover materials are planned.'
  },
  'Recycling campaign': {
    label: 'I confirmed which materials are accepted and arranged safe sorting and transfer to a responsible recipient.',
    record: 'Accepted materials, safe sorting and a responsible recipient for recyclables are confirmed.'
  },
  'Other environmental activity': {
    label: 'I planned how to manage materials and any waste safely, or explained why no collection is needed.',
    record: 'The host reviewed material handling and whether waste collection is needed.'
  }
}

export function readinessFor(category) {
  if (!materials[category]) return readinessChecks
  return readinessChecks.map(check => check.section === 'waste' ? { ...check, ...materials[category] } : check)
}

export function buildEventReadiness({ category, permissionConfirmed, checks = {}, safetyPlan, wasteHandoverPlan }) {
  const requiredChecks = readinessFor(category)
  if (!permissionConfirmed) {
    throw new Error('Confirm that required site or barangay permission has been obtained, or that no additional permission is required.')
  }

  const missing = requiredChecks.filter(check => checks[check.name] !== true)
  if (missing.length) {
    throw new Error('Confirm all safety and site care arrangements before submitting this event.')
  }

  const safety = String(safetyPlan ?? '').trim()
  const handover = String(wasteHandoverPlan ?? '').trim()
  if (safety.length < 10 || handover.length < 3) {
    throw new Error('Complete the safety and site care plans.')
  }

  const safetyRecord = requiredChecks
    .filter(check => check.section === 'safety')
    .map(check => check.record)
    .join(' ')
  const handoverRecord = requiredChecks
    .filter(check => check.section === 'waste')
    .map(check => check.record)
    .join(' ')

  const recordedSafety = safety + '\n\nOrganizer readiness confirmations: ' + safetyRecord
  const recordedHandover = handover + '\n\nOrganizer confirmation: ' + handoverRecord

  if (recordedSafety.length > 1500 || recordedHandover.length > 1500) {
    throw new Error('Shorten the safety or waste handover plan so the required confirmations can be saved.')
  }

  return {
    permission_confirmed: true,
    safety_plan: recordedSafety,
    waste_handover_plan: recordedHandover
  }
}
