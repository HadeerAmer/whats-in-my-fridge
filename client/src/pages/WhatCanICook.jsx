// The main feature: pick ingredients, set filters, get ranked recipe matches.
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import useMeta, { capitalize } from '../utils/useMeta';
import { IngredientChips } from '../components/IngredientInput';
import RecipeCard from '../components/RecipeCard';
import LoadingSpinner from '../components/LoadingSpinner';
import { EmptyState, ErrorMessage, Notice } from '../components/Feedback';

const TIME_OPTIONS = [['', 'Any time'], ['15', 'Up to 15 min'], ['30', 'Up to 30 min'], ['45', 'Up to 45 min'], ['60', 'Up to 1 hour'], ['90', 'Up to 1.5 hours']];

export default function WhatCanICook() {
  const { user } = useAuth();
  const showToast = useToast();
  const { categories, staples: stapleOptions } = useMeta();
  const [params] = useSearchParams();

  const [ingredients, setIngredients] = useState(() => (params.get('ingredients') || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean));
  const [pantry, setPantry] = useState([]);
  const [staples, setStaples] = useState(['salt', 'black pepper', 'olive oil', 'vegetable oil', 'sugar']);
  const [maxTime, setMaxTime] = useState('');
  const [category, setCategory] = useState('');
  const [minMatch, setMinMatch] = useState(25);
  const [includeExternal, setIncludeExternal] = useState(true);

  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [inputError, setInputError] = useState('');
  const resultsRef = useRef(null);
  const autoRan = useRef(false);

  // Load the user's fridge so they can pick from it.
  useEffect(() => {
    if (!user) { setPantry([]); return; }
    api.get('/pantry').then((res) => setPantry(res.data.items)).catch(() => setPantry([]));
  }, [user]);

  const togglePantryItem = (name) => {
    setInputError('');
    setIngredients((list) => (list.includes(name) ? list.filter((i) => i !== name) : [...list, name]));
  };
  const useWholeFridge = () => { setInputError(''); setIngredients(pantry.map((p) => p.name)); };
  const toggleStaple = (s) => setStaples((list) => (list.includes(s) ? list.filter((x) => x !== s) : [...list, s]));

  const search = async (overrideIngredients, { fromFridgeLink = false } = {}) => {
    const list = overrideIngredients ?? ingredients;
    if (list.length === 0 && !user) {
      setInputError('Add at least one ingredient.');
      return;
    }
    // (the server reports an empty fridge itself; the pantry list may still be loading here)
    if (list.length === 0 && user && pantry.length === 0 && !fromFridgeLink) {
      setInputError('Add ingredients here, or add some to your fridge first.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/match', { ingredients: list, maxTime, minMatch, category, includeExternal, staples });
      setResults(res.data);
      setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  // Coming from the Home page search (?ingredients=...) or "Cook with my fridge" (?useFridge=1).
  useEffect(() => {
    if (autoRan.current) return;
    if (ingredients.length > 0) { autoRan.current = true; search(); }
    else if (params.get('useFridge') && user) { autoRan.current = true; search([], { fromFridgeLink: true }); }
  }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  const addMissing = async (recipe) => {
    try {
      const res = await api.post('/shopping', { ingredients: recipe.missingIngredients });
      const { added, skipped } = res.data;
      showToast(added.length ? `Added ${added.length} item${added.length > 1 ? 's' : ''} to your shopping list.` : `Already on your list: ${skipped.join(', ')}.`);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const onSubmit = (e) => { e.preventDefault(); search(); };

  return (
    <div className="container pb-5">
      <header className="page-header">
        <div className="eyebrow mb-2"><i className="bi bi-stars" /> Recipe matcher</div>
        <h1>What can I cook?</h1>
        <p>Choose the ingredients you have. We rank every recipe by how much of it you can already make.</p>
      </header>

      <div className="row g-4">
        <aside className="col-lg-4">
          <form className="surface surface-pad filter-panel" onSubmit={onSubmit} noValidate>
            <h6>Your ingredients</h6>
            <IngredientChips items={ingredients} onChange={(l) => { setIngredients(l); setInputError(''); }} placeholder="Add an ingredient…" invalid={!!inputError} />
            {inputError && <div className="text-danger small mt-2">{inputError}</div>}

            {user && pantry.length > 0 && (
              <div className="mt-4">
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <h6 className="mb-0">From my fridge</h6>
                  <button type="button" className="btn btn-link btn-sm p-0" onClick={useWholeFridge}>Use all</button>
                </div>
                <div className="chip-box">
                  {pantry.map((p) => (
                    <button type="button" key={p.id} className={`chip chip-toggle ${ingredients.includes(p.name) ? 'selected' : ''}`} onClick={() => togglePantryItem(p.name)} aria-pressed={ingredients.includes(p.name)}>
                      {p.displayName}
                    </button>
                  ))}
                </div>
                {ingredients.length === 0 && <div className="form-text">Nothing selected? We will search with your whole fridge.</div>}
              </div>
            )}
            {user && pantry.length === 0 && (
              <div className="form-text mt-3"><Link to="/fridge">Add items to your fridge</Link> to pick them here quickly.</div>
            )}

            <div className="mt-4">
              <h6>Staples I have</h6>
              <div className="chip-box">
                {stapleOptions.map((s) => (
                  <button type="button" key={s} className={`chip chip-toggle ${staples.includes(s) ? 'selected' : ''}`} onClick={() => toggleStaple(s)} aria-pressed={staples.includes(s)}>
                    {capitalize(s)}
                  </button>
                ))}
              </div>
              <div className="form-text">Ticked staples count as available, so they never lower your match.</div>
            </div>

            <hr className="my-4" />
            <div className="row g-3">
              <div className="col-sm-6 col-lg-12">
                <label className="form-label" htmlFor="maxTime">Maximum time</label>
                <select id="maxTime" className="form-select" value={maxTime} onChange={(e) => setMaxTime(e.target.value)}>
                  {TIME_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
              <div className="col-sm-6 col-lg-12">
                <label className="form-label" htmlFor="category">Category</label>
                <select id="category" className="form-select" value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option value="">All categories</option>
                  {categories.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div className="col-12">
                <label className="form-label d-flex justify-content-between" htmlFor="minMatch">
                  <span>Minimum match</span><span className="text-green">{minMatch}%</span>
                </label>
                <input id="minMatch" type="range" className="form-range" min="0" max="100" step="5" value={minMatch} onChange={(e) => setMinMatch(Number(e.target.value))} />
              </div>
              <div className="col-12">
                <div className="form-check form-switch">
                  <input id="includeExternal" className="form-check-input" type="checkbox" role="switch" checked={includeExternal} onChange={(e) => setIncludeExternal(e.target.checked)} />
                  <label className="form-check-label" htmlFor="includeExternal">Include recipes from TheMealDB</label>
                </div>
              </div>
            </div>

            <button type="submit" className="btn btn-primary btn-lg w-100 mt-4" disabled={loading}>
              {loading ? <><span className="spinner-border spinner-border-sm me-2" />Searching…</> : <><i className="bi bi-search me-2" />Find Recipes</>}
            </button>
          </form>
        </aside>

        <section className="col-lg-8" ref={resultsRef} style={{ scrollMarginTop: 90 }}>
          {loading && <LoadingSpinner label="Finding recipes for you…" />}
          {!loading && error && <ErrorMessage message={error} onRetry={() => search()} />}
          {!loading && !error && !results && (
            <div className="surface">
              <EmptyState icon="bi-basket" title="Add ingredients to get started" text="Type a few ingredients (or pick them from your fridge), then press Find Recipes." />
            </div>
          )}
          {!loading && !error && results && <Results results={results} onAddMissing={addMissing} includeExternal={includeExternal} />}
        </section>
      </div>
    </div>
  );
}

function Results({ results, onAddMissing }) {
  const { local, external, externalStatus, externalNote, usedPantry, ingredients } = results;
  const nothing = local.length === 0 && external.length === 0;

  return (
    <>
      {usedPantry && (
        <div className="mb-3"><Notice type="success" icon="bi-snow">Searching with everything in your fridge: {ingredients.map(capitalize).join(', ')}.</Notice></div>
      )}

      {nothing && (
        <div className="surface mb-4">
          <EmptyState
            icon="bi-search"
            title="No matching recipes"
            text="Try adding more ingredients, lowering the minimum match, or removing the time and category filters."
          />
        </div>
      )}

      {local.length > 0 && (
        <div className="mb-5">
          <div className="d-flex justify-content-between align-items-end mb-3">
            <div>
              <h2 className="section-title">From our kitchen</h2>
              <p className="text-muted mb-0 small">{local.length} recipe{local.length > 1 ? 's' : ''}, best matches first</p>
            </div>
          </div>
          <div className="row g-4">
            {local.map((r) => (
              <div className="col-sm-6 col-xl-6" key={r.id}><RecipeCard recipe={r} showMatch onAddMissing={onAddMissing} /></div>
            ))}
          </div>
        </div>
      )}

      {externalStatus === 'unavailable' && (
        <Notice type="warn" icon="bi-wifi-off">Extra recipes are offline, showing our own recipes.</Notice>
      )}
      {externalNote === 'enough_local' && (
        <Notice type="info">You have 10+ strong matches in our kitchen, so we did not search TheMealDB this time.</Notice>
      )}
      {external.length > 0 && (
        <div>
          <h2 className="section-title">More ideas from TheMealDB</h2>
          <p className="text-muted small mb-3">
            Recipes that use your {[...new Set(external.flatMap((e) => e.matchedIngredients))].join(', ')}. Open one to see the full ingredient list.
            {externalStatus === 'cached' && <span className="ms-1"><i className="bi bi-clock-history me-1" />Served from our 24-hour cache.</span>}
          </p>
          <div className="row g-4">
            {external.map((r) => (
              <div className="col-sm-6 col-xl-4" key={r.externalId}><RecipeCard recipe={r} /></div>
            ))}
          </div>
        </div>
      )}
      {externalStatus && externalStatus !== 'unavailable' && external.length === 0 && (
        <Notice type="info">TheMealDB has no extra recipes for these ingredients.</Notice>
      )}
    </>
  );
}
