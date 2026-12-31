// Free-text venue or spot, suggesting places already used so names stay consistent
export default function PlaceInput({ value, onChange, suggestions = [] }) {
  return (
    <div className="form-group">
      <label htmlFor="memory-place">Place (optional)</label>
      <input id="memory-place" type="text" list="memory-places" autoComplete="off" value={value}
        onChange={e => onChange(e.target.value)} placeholder="e.g. Little Caesars Arena" />
      <datalist id="memory-places">
        {suggestions.map(p => <option key={p} value={p} />)}
      </datalist>
    </div>
  );
}
