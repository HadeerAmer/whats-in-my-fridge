import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage, getFieldErrors } from '../services/api';
import { useToast } from '../context/ToastContext';
import { validatePantryItem, todayISO } from '../utils/validation';
import useMeta from '../utils/useMeta';
import FormInput from '../components/FormInput';
import { IngredientAutocomplete } from '../components/IngredientInput';
import LoadingSpinner from '../components/LoadingSpinner';
import { EmptyState, ErrorMessage, LoadingSpinnerInline, PageHeader } from '../components/Feedback';

const EMPTY_FORM = { ingredient: '', quantity: '', unit: '', expiryDate: '' };

// Days until a YYYY-MM-DD date (0 = today).
function daysUntil(date) {
  const [y, m, d] = date.split('-').map(Number);
  const target = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target - today) / 86400000);
}

function ExpiryBadge({ date }) {
  if (!date) return <span className="expiry none">No expiry date</span>;
  const days = daysUntil(date);
  const label = new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  if (days < 0) return <span className="expiry today">Expired {label}</span>;
  if (days === 0) return <span className="expiry today">Use today</span>;
  if (days <= 3) return <span className="expiry soon">Use within {days} day{days > 1 ? 's' : ''}</span>;
  return <span className="expiry ok">Use by {label}</span>;
}

export default function MyFridge() {
  const { units } = useMeta();
  const showToast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const load = () => {
    setLoading(true);
    setLoadError('');
    api.get('/pantry')
      .then((res) => setItems(res.data.items))
      .catch((err) => setLoadError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const setField = (name, value) => {
    setForm((f) => ({ ...f, [name]: value }));
    setErrors((e) => ({ ...e, [name]: undefined }));
    setFormError('');
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    const errs = validatePantryItem(form, items.map((i) => i.name));
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    try {
      const res = await api.post('/pantry', { ...form, ingredient: form.ingredient.trim(), quantity: Number(form.quantity) });
      setItems((list) => [...list, res.data.item].sort((a, b) => (a.expiryDate || '9999').localeCompare(b.expiryDate || '9999') || a.name.localeCompare(b.name)));
      setForm(EMPTY_FORM);
      showToast(`${res.data.item.displayName} added to your fridge.`);
    } catch (err) {
      setErrors(getFieldErrors(err));
      setFormError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (item) => {
    setDeletingId(item.id);
    try {
      await api.delete(`/pantry/${item.id}`);
      setItems((list) => list.filter((i) => i.id !== item.id));
      showToast(`${item.displayName} removed.`);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setDeletingId(null);
    }
  };

  const expiringSoon = items.filter((i) => i.expiryDate && daysUntil(i.expiryDate) <= 3).length;

  return (
    <div className="container pb-5">
      <PageHeader eyebrow={<><i className="bi bi-snow" /> My Kitchen</>} title="My Fridge" text="Keep track of the ingredients you have. We use them to find recipes and warn you before things expire.">
        {items.length > 0 && <Link to="/cook?useFridge=1" className="btn btn-primary"><i className="bi bi-magic me-2" />Cook with my fridge</Link>}
      </PageHeader>

      <div className="row g-4">
        <div className="col-lg-4">
          <form className="surface surface-pad" onSubmit={onSubmit} noValidate>
            <h2 className="h5 mb-3">Add an ingredient</h2>
            {formError && <div className="mb-3"><ErrorMessage message={formError} /></div>}
            <div className="mb-3">
              <label htmlFor="ingredient" className="form-label">Ingredient</label>
              <IngredientAutocomplete
                id="ingredient"
                name="ingredient"
                value={form.ingredient}
                onChange={(v) => setField('ingredient', v)}
                exclude={items.map((i) => i.name)}
                placeholder="Start typing, e.g. tom…"
                invalid={!!errors.ingredient}
              />
              {errors.ingredient && <div className="invalid-feedback d-block">{errors.ingredient}</div>}
            </div>
            <div className="row g-2 mb-3">
              <FormInput className="col-6" label="Quantity" name="quantity" type="number" min="0" step="any" inputMode="decimal" value={form.quantity} onChange={(e) => setField('quantity', e.target.value)} error={errors.quantity} />
              <FormInput className="col-6" as="select" label="Unit" name="unit" value={form.unit} onChange={(e) => setField('unit', e.target.value)} error={errors.unit}>
                <option value="">Choose…</option>
                {units.map((u) => <option key={u} value={u}>{u}</option>)}
              </FormInput>
            </div>
            <FormInput className="mb-4" label="Expiry date (optional)" name="expiryDate" type="date" min={todayISO()} value={form.expiryDate} onChange={(e) => setField('expiryDate', e.target.value)} error={errors.expiryDate} />
            <button type="submit" className="btn btn-primary w-100" disabled={saving}>
              {saving ? <LoadingSpinnerInline label="Adding…" /> : <><i className="bi bi-plus-lg me-1" />Add to fridge</>}
            </button>
          </form>
        </div>

        <div className="col-lg-8">
          {loading ? <LoadingSpinner label="Opening your fridge…" /> : loadError ? <ErrorMessage message={loadError} onRetry={load} /> : (
            <>
              {items.length > 0 && (
                <div className="row g-3 mb-3">
                  <div className="col-6"><div className="surface stat"><div className="value">{items.length}</div><div className="label">ingredients in your fridge</div></div></div>
                  <div className="col-6"><div className="surface stat"><div className={`value ${expiringSoon ? 'text-orange' : ''}`}>{expiringSoon}</div><div className="label">expiring within 3 days</div></div></div>
                </div>
              )}
              <div className="surface">
                {items.length === 0 ? (
                  <EmptyState icon="bi-snow" title="Your fridge is empty" text="Add the ingredients you have at home and we will suggest recipes that use them." />
                ) : (
                  items.map((item) => (
                    <div className="list-row" key={item.id}>
                      <span className="ing-avatar">{item.name.slice(0, 2)}</span>
                      <div className="flex-grow-1 min-w-0">
                        <div className="fw-semibold text-truncate">{item.displayName}</div>
                        <div className="small text-muted">{item.quantity} {item.unit} · {item.category}</div>
                      </div>
                      <div className="d-none d-sm-block"><ExpiryBadge date={item.expiryDate} /></div>
                      <button type="button" className="btn btn-sm btn-outline-danger btn-icon" onClick={() => remove(item)} disabled={deletingId === item.id} aria-label={`Remove ${item.displayName}`} title="Remove">
                        {deletingId === item.id ? <span className="spinner-border spinner-border-sm" /> : <i className="bi bi-trash3" />}
                      </button>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
