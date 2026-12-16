import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api, { getErrorMessage } from '../services/api';
import useMeta from '../utils/useMeta';
import RecipeCard from '../components/RecipeCard';
import LoadingSpinner from '../components/LoadingSpinner';
import { EmptyState, ErrorMessage, PageHeader } from '../components/Feedback';

const PAGE_SIZE = 12;

export default function BrowseRecipes() {
  const { categories } = useMeta();
  const [params, setParams] = useSearchParams();
  const category = params.get('category') || '';
  const maxTime = params.get('maxTime') || '';
  const search = params.get('search') || '';

  const [searchText, setSearchText] = useState(search);
  const [recipes, setRecipes] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');

  // Filters live in the URL so they survive a refresh and can be shared.
  const updateParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setParams(next, { replace: true });
  };

  // Debounce typing in the search box.
  useEffect(() => {
    const t = setTimeout(() => { if (searchText.trim() !== search) updateParam('search', searchText.trim()); }, 350);
    return () => clearTimeout(t);
  }, [searchText]); // eslint-disable-line react-hooks/exhaustive-deps

  const fetchPage = (pageNo) => api.get('/recipes', { params: { search, category, maxTime, page: pageNo, limit: PAGE_SIZE } });

  const load = () => {
    setLoading(true);
    setError('');
    fetchPage(1)
      .then((res) => { setRecipes(res.data.recipes); setTotal(res.data.total); setPage(1); setTotalPages(res.data.totalPages); })
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  };
  useEffect(load, [search, category, maxTime]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const res = await fetchPage(page + 1);
      setRecipes((list) => [...list, ...res.data.recipes]);
      setPage(page + 1);
      setTotalPages(res.data.totalPages);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoadingMore(false);
    }
  };

  const clearFilters = () => { setSearchText(''); setParams({}, { replace: true }); };
  const hasFilters = search || category || maxTime;

  return (
    <div className="container pb-5">
      <PageHeader eyebrow={<><i className="bi bi-journal-richtext" /> Recipes</>} title="Browse recipes" text="All recipes from our kitchen and the community. Search by name or ingredient." />

      <div className="surface surface-pad mb-4">
        <div className="row g-3 align-items-end">
          <div className="col-md-6">
            <label className="form-label" htmlFor="search">Search</label>
            <div className="position-relative">
              <i className="bi bi-search position-absolute text-muted" style={{ left: 14, top: '50%', transform: 'translateY(-50%)' }} />
              <input id="search" type="search" className="form-control ps-5" placeholder="Try “pasta” or “chickpeas”" value={searchText} onChange={(e) => setSearchText(e.target.value)} />
            </div>
          </div>
          <div className="col-sm-6 col-md-3">
            <label className="form-label" htmlFor="maxTimeFilter">Max. preparation time</label>
            <select id="maxTimeFilter" className="form-select" value={maxTime} onChange={(e) => updateParam('maxTime', e.target.value)}>
              <option value="">Any time</option>
              <option value="15">15 min or less</option>
              <option value="30">30 min or less</option>
              <option value="45">45 min or less</option>
              <option value="60">1 hour or less</option>
            </select>
          </div>
          <div className="col-sm-6 col-md-3">
            {hasFilters && <button type="button" className="btn btn-light-outline w-100" onClick={clearFilters}><i className="bi bi-x-lg me-1" />Clear filters</button>}
          </div>
        </div>
        <div className="pill-filter mt-3" role="group" aria-label="Category">
          <button type="button" className={!category ? 'active' : ''} onClick={() => updateParam('category', '')}>All</button>
          {categories.map((c) => (
            <button type="button" key={c} className={category === c ? 'active' : ''} onClick={() => updateParam('category', c)}>{c}</button>
          ))}
        </div>
      </div>

      {loading ? <LoadingSpinner label="Loading recipes…" /> : error && recipes.length === 0 ? <ErrorMessage message={error} onRetry={load} /> : recipes.length === 0 ? (
        <div className="surface">
          <EmptyState icon="bi-search" title="No recipes found" text="Try a different search word or remove some filters." actionLabel={hasFilters ? 'Clear filters' : undefined} onAction={hasFilters ? clearFilters : undefined} />
        </div>
      ) : (
        <>
          <p className="text-muted small mb-3">Showing {recipes.length} of {total} recipe{total !== 1 ? 's' : ''}</p>
          <div className="row g-4">
            {recipes.map((r) => <div className="col-sm-6 col-lg-4 col-xl-3" key={r.id}><RecipeCard recipe={r} /></div>)}
          </div>
          {error && <div className="mt-3"><ErrorMessage message={error} /></div>}
          {page < totalPages && (
            <div className="text-center mt-5">
              <button type="button" className="btn btn-light-outline btn-lg" onClick={loadMore} disabled={loadingMore}>
                {loadingMore ? <><span className="spinner-border spinner-border-sm me-2" />Loading…</> : 'Load more recipes'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
