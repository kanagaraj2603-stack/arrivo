import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, asList, fmtDate, idOf } from '../lib/api.js';
import { parseStops, REF_ENDPOINTS, RESOURCES, stopsToText } from '../lib/resources.js';
import { ErrorState, Spinner, StatusBadge } from '../components/ui.jsx';

const LABELS = { busId: 'Bus', routeId: 'Route', driverId: 'Driver', studentId: 'Student', studentName: 'Student', rollNo: 'Roll no' };
const labelFor = (key) => LABELS[key] || key.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());

export default function ResourcePage({ resource }) {
  const config = RESOURCES[resource];
  const [items, setItems] = useState([]);
  const [refs, setRefs] = useState({});
  const [form, setForm] = useState({});
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  const refNames = useMemo(
    () => [...new Set(config.fields.filter((f) => f.selectFrom).map((f) => f.selectFrom))],
    [config],
  );

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [data, ...refData] = await Promise.all([
        api(config.endpoint),
        ...refNames.map((n) => api(REF_ENDPOINTS[n]).catch(() => [])),
      ]);
      setItems(asList(data));
      setRefs(Object.fromEntries(refNames.map((n, i) => [n, asList(refData[i])])));
    } catch (err) { setError(err); } finally { setLoading(false); }
  }, [config, refNames]);

  useEffect(() => { setForm({}); setEditingId(null); setSearch(''); load(); }, [load]);

  const refLabel = (field, value) => {
    if (value == null || value === '') return '—';
    const list = refs[field?.selectFrom] || [];
    const found = list.find((x) => String(idOf(x)) === String(value));
    return found ? field.optionLabel(found) : value;
  };

  const renderCell = (item, key) => {
    const field = config.fields.find((f) => f.name === key);
    const value = item[key];
    if (key === 'stops') return Array.isArray(value) ? `${value.length} stop${value.length === 1 ? '' : 's'}` : '—';
    if (key === 'status' || key === 'priority') return <StatusBadge status={value} />;
    if (key === 'date') return fmtDate(value);
    if (key === 'cost') return value != null ? `₹${Number(value).toLocaleString()}` : '—';
    if (field?.selectFrom) return refLabel(field, value);
    return value ?? '—';
  };

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true); setNotice(null);
    const body = {};
    for (const field of config.fields) {
      const raw = form[field.name];
      if (raw === '' || raw == null) continue;
      if (field.type === 'stops') body[field.name] = parseStops(raw);
      else if (field.type === 'number') body[field.name] = Number(raw);
      else body[field.name] = raw;
    }
    try {
      if (editingId) await api(`${config.endpoint}/${editingId}`, { method: 'PUT', body });
      else await api(config.endpoint, { method: 'POST', body });
      setNotice(editingId ? 'Updated successfully.' : 'Added successfully.');
      setForm({}); setEditingId(null);
      await load();
    } catch (err) { setNotice(`⚠️ ${err.message}`); } finally { setSaving(false); }
  };

  const edit = (item) => {
    const next = {};
    for (const field of config.fields) {
      const v = item[field.name];
      if (field.type === 'stops') next[field.name] = stopsToText(v);
      else if (field.type === 'date' && v) next[field.name] = String(v).slice(0, 10);
      else next[field.name] = v ?? '';
    }
    setForm(next); setEditingId(idOf(item));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const remove = async (item) => {
    const name = item.name || item.number || item.title || idOf(item);
    if (!window.confirm(`Delete "${name}"? This cannot be undone.`)) return;
    try {
      await api(`${config.endpoint}/${idOf(item)}`, { method: 'DELETE' });
      setNotice('Deleted.');
      await load();
    } catch (err) { setNotice(`⚠️ ${err.message}`); }
  };

  const filtered = items.filter((item) =>
    JSON.stringify(item).toLowerCase().includes(search.toLowerCase()));

  if (loading) return <Spinner label={`Loading ${config.title.toLowerCase()}…`} />;
  if (error) return <ErrorState error={error} onRetry={load} />;

  return (
    <div className="page">
      <div className="page-head">
        <h1>{config.icon} {config.title}</h1>
        <span className="badge">{items.length} record{items.length === 1 ? '' : 's'}</span>
      </div>
      {notice && <div className="alert alert-info">{notice}</div>}

      <form className="card glass form-card" onSubmit={submit}>
        <h3>{editingId ? `✏️ Edit ${config.title.replace(/s$/, '')}` : `➕ Add ${config.title.replace(/s$/, '')}`}</h3>
        <div className="form-grid">
          {config.fields.map((field) => (
            <label key={field.name} className={field.wide ? 'wide' : ''}>
              {field.label}{field.required ? ' *' : ''}
              {field.selectFrom ? (
                <select value={form[field.name] ?? ''} onChange={(e) => setForm({ ...form, [field.name]: e.target.value })}>
                  <option value="">— Select —</option>
                  {(refs[field.selectFrom] || []).map((opt) => (
                    <option key={idOf(opt)} value={idOf(opt)}>{field.optionLabel(opt)}</option>
                  ))}
                </select>
              ) : field.type === 'select' ? (
                <select value={form[field.name] ?? ''} onChange={(e) => setForm({ ...form, [field.name]: e.target.value })}>
                  <option value="">— Select —</option>
                  {field.options.map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
              ) : field.type === 'textarea' || field.type === 'stops' ? (
                <textarea rows={field.type === 'stops' ? 5 : 3} required={field.required}
                  placeholder={field.placeholder} value={form[field.name] ?? ''}
                  onChange={(e) => setForm({ ...form, [field.name]: e.target.value })} />
              ) : (
                <input type={field.type || 'text'} step={field.step} required={field.required}
                  placeholder={field.placeholder} value={form[field.name] ?? ''}
                  onChange={(e) => setForm({ ...form, [field.name]: e.target.value })} />
              )}
            </label>
          ))}
        </div>
        <div className="row-gap">
          <button className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving…' : editingId ? 'Save changes' : `Add ${config.title.replace(/s$/, '')}`}
          </button>
          {editingId && (
            <button type="button" className="btn btn-ghost" onClick={() => { setForm({}); setEditingId(null); }}>
              Cancel edit
            </button>
          )}
        </div>
      </form>

      <div className="card glass">
        <div className="table-tools">
          <input className="search" placeholder={`🔎 Search ${config.title.toLowerCase()}…`}
            value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        {filtered.length === 0 ? (
          <p className="muted pad">No records yet — add the first one above.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>{config.columns.map((c) => <th key={c}>{labelFor(c)}</th>)}<th>Actions</th></tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr key={idOf(item)}>
                    {config.columns.map((c) => <td key={c}>{renderCell(item, c)}</td>)}
                    <td className="actions">
                      <button className="btn btn-small btn-ghost" onClick={() => edit(item)}>✏️ Edit</button>
                      <button className="btn btn-small btn-danger" onClick={() => remove(item)}>🗑️ Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
