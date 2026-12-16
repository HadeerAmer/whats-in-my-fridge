import { useEffect, useState } from 'react';
import api, { getErrorMessage, getFieldErrors } from '../services/api';
import { useToast } from '../context/ToastContext';
import { IngredientAutocomplete } from '../components/IngredientInput';
import LoadingSpinner from '../components/LoadingSpinner';
import { EmptyState, ErrorMessage, LoadingSpinnerInline, PageHeader } from '../components/Feedback';

export default function ShoppingList() {
  const showToast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [newItem, setNewItem] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [adding, setAdding] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const load = () => {
    setLoading(true);
    setLoadError('');
    api.get('/shopping')
      .then((res) => setItems(res.data.items))
      .catch((err) => setLoadError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const add = async (e) => {
    e?.preventDefault();
    const name = newItem.trim();
    if (!name) return setFieldError('Ingredient is required.');
    if (!/^[a-zA-Z][a-zA-Z\s'-]{0,39}$/.test(name)) return setFieldError('Use letters only (max 40 characters).');
    if (items.some((i) => i.name === name.toLowerCase() && !i.isBought)) return setFieldError('Already on your list.');
    setAdding(true);
    try {
      const res = await api.post('/shopping', { ingredient: name });
      setItems(res.data.items);
      setNewItem('');
      showToast('Added to your shopping list.');
    } catch (err) {
      setFieldError(getFieldErrors(err).ingredient || getErrorMessage(err));
    } finally {
      setAdding(false);
    }
  };

  const toggle = async (item) => {
    setBusyId(item.id);
    // Optimistic update: tick immediately, roll back if the server fails.
    setItems((list) => list.map((i) => (i.id === item.id ? { ...i, isBought: !i.isBought } : i)));
    try {
      await api.patch(`/shopping/${item.id}`, { isBought: !item.isBought });
    } catch (err) {
      setItems((list) => list.map((i) => (i.id === item.id ? item : i)));
      showToast(getErrorMessage(err), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (item) => {
    setBusyId(item.id);
    try {
      await api.delete(`/shopping/${item.id}`);
      setItems((list) => list.filter((i) => i.id !== item.id));
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const clearBought = async () => {
    try {
      const res = await api.delete('/shopping', { params: { bought: true } });
      setItems((list) => list.filter((i) => !i.isBought));
      showToast(res.data.message);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const toBuy = items.filter((i) => !i.isBought);
  const bought = items.filter((i) => i.isBought);

  const renderRow = (item) => (
    <div key={item.id} className={`shop-item ${item.isBought ? 'bought' : ''}`}>
      <input
        type="checkbox"
        className="form-check-input"
        id={`shop-${item.id}`}
        checked={item.isBought}
        onChange={() => toggle(item)}
        disabled={busyId === item.id}
      />
      <label htmlFor={`shop-${item.id}`} className="flex-grow-1 min-w-0" style={{ cursor: 'pointer' }}>
        <span className="name fw-semibold d-block text-truncate">{item.displayName}</span>
        <small className="text-muted">{item.isBought ? 'Bought' : item.category}</small>
      </label>
      <button type="button" className="btn btn-sm btn-outline-danger btn-icon" onClick={() => remove(item)} disabled={busyId === item.id} aria-label={`Delete ${item.displayName}`} title="Delete">
        <i className="bi bi-trash3" />
      </button>
    </div>
  );

  return (
    <div className="container pb-5">
      <PageHeader eyebrow={<><i className="bi bi-cart3" /> My Kitchen</>} title="Shopping List" text="Everything you still need. Add items yourself or straight from a recipe's missing ingredients." />

      <div className="row g-4">
        <div className="col-lg-4 order-lg-2">
          <form className="surface surface-pad" onSubmit={add} noValidate>
            <h2 className="h5 mb-3">Add an item</h2>
            <label htmlFor="newItem" className="form-label">Ingredient</label>
            <IngredientAutocomplete id="newItem" value={newItem} onChange={(v) => { setNewItem(v); setFieldError(''); }} placeholder="e.g. eggs" invalid={!!fieldError} />
            {fieldError && <div className="invalid-feedback d-block">{fieldError}</div>}
            <button type="submit" className="btn btn-primary w-100 mt-3" disabled={adding}>
              {adding ? <LoadingSpinnerInline label="Adding…" /> : <><i className="bi bi-plus-lg me-1" />Add to list</>}
            </button>
          </form>
          {items.length > 0 && (
            <div className="row g-3 mt-1">
              <div className="col-6"><div className="surface stat"><div className="value">{toBuy.length}</div><div className="label">to buy</div></div></div>
              <div className="col-6"><div className="surface stat"><div className="value text-green">{bought.length}</div><div className="label">bought</div></div></div>
            </div>
          )}
        </div>

        <div className="col-lg-8 order-lg-1">
          {loading ? <LoadingSpinner label="Loading your list…" /> : loadError ? <ErrorMessage message={loadError} onRetry={load} /> : items.length === 0 ? (
            <div className="surface">
              <EmptyState icon="bi-cart-check" title="Your shopping list is empty" text="Add items here, or add the missing ingredients of any recipe with one click." actionLabel="Find recipes" actionTo="/cook" />
            </div>
          ) : (
            <>
              <h2 className="h6 text-muted text-uppercase mb-2">To buy ({toBuy.length})</h2>
              <div className="surface mb-4">
                {toBuy.length === 0 ? <p className="text-muted p-3 mb-0"><i className="bi bi-check2-all me-2 text-green" />All done — nothing left to buy!</p> : toBuy.map(renderRow)}
              </div>
              {bought.length > 0 && (
                <>
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <h2 className="h6 text-muted text-uppercase mb-0">Bought ({bought.length})</h2>
                    <button type="button" className="btn btn-link btn-sm p-0 text-muted" onClick={clearBought}>Clear bought items</button>
                  </div>
                  <div className="surface">{bought.map(renderRow)}</div>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
