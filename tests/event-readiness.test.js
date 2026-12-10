import test from 'node:test'
import assert from 'node:assert/strict'
import { buildEventReadiness, readinessChecks } from '../src/event-readiness.js'

const completeChecks = Object.fromEntries(readinessChecks.map(check => [check.name, true]))
const base = {
  permissionConfirmed: true,
  checks: completeChecks,
  safetyPlan: 'The activity will use a supervised public meeting area.',
  wasteHandoverPlan: 'Segregated bags will be handed to the assigned collection team.'
}

test('requires site permission confirmation', () => {
  assert.throws(
    () => buildEventReadiness({ ...base, permissionConfirmed: false }),
    /permission/i
  )
})

test('requires every safety and waste-readiness confirmation', () => {
  const checks = { ...completeChecks, hazard_response: false }
  assert.throws(
    () => buildEventReadiness({ ...base, checks }),
    /every safety and waste-readiness item/i
  )
})

test('persists organizer safety and waste confirmations in the reviewed event fields', () => {
  const result = buildEventReadiness(base)
  assert.equal(result.permission_confirmed, true)
  assert.match(result.safety_plan, /waterways, drains, culverts, floodwater/i)
  assert.match(result.safety_plan, /will not handle medical, chemical, unknown/i)
  assert.match(result.safety_plan, /responsible supervisor is assigned/i)
  assert.match(result.waste_handover_plan, /waste segregation and handover/i)
})

test('keeps the maximum safety-plan input within the database field limit after confirmations are appended', () => {
  const result = buildEventReadiness({ ...base, safetyPlan: 'x'.repeat(800) })
  assert.ok(result.safety_plan.length <= 1500)
})

test('rejects text that would exceed the database field limits after confirmations are appended', () => {
  assert.throws(
    () => buildEventReadiness({ ...base, safetyPlan: 'x'.repeat(1300) }),
    /Shorten the safety or waste handover plan/i
  )
})
