import { activityStatus } from './workspace-navigation.js'

export function activityGroup({ status, events }, now = Date.now()) {
  if (status === 'withdrawn') return 'Withdrawn'
  if (events?.lifecycle_status === 'canceled') return 'Canceled'
  if (events?.review_status !== 'approved') return 'Unconfirmed'
  return activityStatus(events, now)
}

export function canWithdraw({ status, events }, now = Date.now()) {
  return status === 'registered' &&
    (events?.lifecycle_status === 'canceled' || Date.parse(events?.starts_at) > now)
}

export function showRecord(row, now = Date.now()) {
  return row.status === 'registered' && ['Ended', 'Completed'].includes(activityGroup(row, now))
}
