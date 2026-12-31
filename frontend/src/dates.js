// Memory and visit dates are calendar days stored as midnight UTC, so they must be
// shown in UTC. In local time, US time zones would show the day before.
export function formatDay(d, options) {
  return d ? new Date(d).toLocaleDateString('en-US', { ...options, timeZone: 'UTC' }) : '';
}

// Today in the user's own time zone, as YYYY-MM-DD for date inputs
export function today() {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
}
