// Helpers for a memory's list of locations: { place, city, state, country, lat, lng }

export const hasPin = l => l.lat != null && l.lng != null;

const join = parts => parts.filter(Boolean).join(', ');

export const fullLabel = l => join([l.place, l.city, l.state, l.country]);

// "City, State" in the US, "City, Country" elsewhere
function shortLabel({ place, city, state, country }) {
  return country === 'United States' && state
    ? join([place, city, state])
    : join([place, city || state, country]);
}

// Card label: the first location, then how many more there are
export function cardLabel(locations) {
  if (!locations.length) return '';
  const [first] = locations;
  return join([shortLabel(first), locations.length > 1 && `+${locations.length - 1}`]);
}

// Form rows. `key` keeps React rows stable and `label` is the search box text; neither is saved.
let nextKey = 0;
export function newRow(l = {}) {
  return {
    key: nextKey++,
    label: hasPin(l) ? join([l.city || l.state, l.country]) : '',
    place: l.place || '', city: l.city || '', state: l.state || '', country: l.country || '',
    lat: l.lat, lng: l.lng
  };
}

export const toRows = locations => (locations.length ? locations.map(newRow) : [newRow()]);

export const fromRows = rows => rows.map(({ key, label, ...location }) => location);
