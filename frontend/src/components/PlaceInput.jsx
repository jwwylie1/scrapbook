import { useId } from 'react';

// Free-text venue or spot, suggesting places already used so names stay consistent
export default function PlaceInput({ value, onChange, suggestions = [] }) {
  const id = useId();
  return (
    <div className="form-group">
      <label htmlFor={id}>Place (optional)</label>
      <input id={id} type="text" list={`${id}-list`} autoComplete="off" value={value}
        onChange={e => onChange(e.target.value)} placeholder="e.g. Little Caesars Arena" />
      <datalist id={`${id}-list`}>
        {suggestions.map(p => <option key={p} value={p} />)}
      </datalist>
    </div>
  );
}
