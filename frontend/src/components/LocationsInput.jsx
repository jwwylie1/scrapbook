import LocationSearch from './LocationSearch';
import PlaceInput from './PlaceInput';
import { hasPin, newRow } from '../locations';

const FIELDS = [['city', 'City'], ['state', 'State'], ['country', 'Country']];

// Editable list of locations, each with a map search and a free-text place
export default function LocationsInput({ rows, onChange, places, disabled }) {
  const update = (key, changes) => onChange(rows.map(r => (r.key === key ? { ...r, ...changes } : r)));
  const many = rows.length > 1;

  function select(key, loc) {
    update(key, loc || { label: '', city: '', state: '', country: '', lat: undefined, lng: undefined });
  }

  return (
    <>
      {rows.map((r, i) => (
        <div key={r.key} className={many ? 'location-row' : undefined} role="group" aria-label={`Location ${i + 1}`}>
          <div className="form-group">
            <div className="location-row-head">
              <label>{many ? `Location ${i + 1}` : 'Location'}</label>
              {many && (
                <button type="button" disabled={disabled} aria-label={`Remove location ${i + 1}`}
                  onClick={() => onChange(rows.filter(x => x.key !== r.key))}>Remove</button>
              )}
            </div>
            <LocationSearch value={r.label ? r : null} onChange={loc => select(r.key, loc)} />
          </div>

          {/* Editable overrides shown after a place is selected */}
          {(hasPin(r) || r.city || r.state || r.country) && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginTop: -8, marginBottom: 16 }}>
              {FIELDS.map(([field, name]) => (
                <div key={field}>
                  <label style={{ fontSize: 11 }}>{name}</label>
                  <input type="text" aria-label={name} value={r[field]} onChange={e => update(r.key, { [field]: e.target.value })}
                    style={{ fontSize: 13, padding: '8px 10px' }} />
                </div>
              ))}
            </div>
          )}

          <PlaceInput value={r.place} onChange={place => update(r.key, { place })} suggestions={places} />
        </div>
      ))}
      <button type="button" className="btn-secondary location-add" disabled={disabled}
        onClick={() => onChange([...rows, newRow()])}>+ Add another location</button>
    </>
  );
}
