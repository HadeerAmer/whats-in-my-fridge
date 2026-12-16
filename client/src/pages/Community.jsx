import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import RecipeCard from '../components/RecipeCard';
import LoadingSpinner from '../components/LoadingSpinner';
import { ConfirmDialog, EmptyState, ErrorMessage, PageHeader } from '../components/Feedback';

export default function Community() {
  const { user } = useAuth();
  const showToast = useToast();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'mine' ? 'mine' : 'all';

  const [recipes, setRecipes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = () => {
    if (tab === 'mine' && !user) { setLoading(false); setRecipes([]); return; }
    setLoading(true);
    setError('');
    api.get('/community', { params: tab === 'mine' ? { mine: true } : {} })
      .then((res) => setRecipes(res.data.recipes))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  };
  useEffect(load, [tab, user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await api.delete(`/community/${toDelete.id}`);
      setRecipes((list) => list.filter((r) => r.id !== toDelete.id));
      showToast('Recipe deleted.');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setDeleting(false);
      setToDelete(null);
    }
  };

  const setTab = (t) => setParams(t === 'mine' ? { tab: 'mine' } : {}, { replace: true });

  return (
    <div className="container pb-5">
      <PageHeader eyebrow={<><i className="bi bi-people" /> Community</>} title="Community recipes" text="Recipes shared by home cooks like you. Have a favourite? Share it with everyone.">
        <Link to="/share" className="btn btn-primary"><i className="bi bi-plus-lg me-1" />Share a recipe</Link>
      </PageHeader>

      <div className="seg-tabs mb-4" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'all'} className={tab === 'all' ? 'active' : ''} onClick={() => setTab('all')}>All Recipes</button>
        <button type="button" role="tab" aria-selected={tab === 'mine'} className={tab === 'mine' ? 'active' : ''} onClick={() => setTab('mine')}>My Recipes</button>
      </div>

      {tab === 'mine' && !user ? (
        <div className="surface">
          <EmptyState icon="bi-person-lock" title="Log in to see your recipes" text="Your shared recipes appear here, where you can edit or delete them." actionLabel="Log in" actionTo="/login" />
        </div>
      ) : loading ? <LoadingSpinner label="Loading community recipes…" /> : error ? <ErrorMessage message={error} onRetry={load} /> : recipes.length === 0 ? (
        <div className="surface">
          {tab === 'mine'
            ? <EmptyState icon="bi-journal-plus" title="You have not shared any recipes yet" text="Share your favourite dish and it will show up here." actionLabel="Share a recipe" actionTo="/share" />
            : <EmptyState icon="bi-people" title="No community recipes yet" text="Be the first to share a recipe with everyone." actionLabel="Share a recipe" actionTo="/share" />}
        </div>
      ) : (
        <div className="row g-4">
          {recipes.map((r) => (
            <div className="col-sm-6 col-lg-4 col-xl-3" key={r.id}>
              <RecipeCard recipe={r}>
                {tab === 'mine' && user && r.authorId === user.id && (
                  <div className="ms-auto d-flex gap-1">
                    <Link to={`/share/${r.id}/edit`} className="btn btn-sm btn-light-outline btn-icon" title="Edit" aria-label={`Edit ${r.title}`}><i className="bi bi-pencil" /></Link>
                    <button type="button" className="btn btn-sm btn-outline-danger btn-icon" title="Delete" aria-label={`Delete ${r.title}`} onClick={() => setToDelete(r)}><i className="bi bi-trash3" /></button>
                  </div>
                )}
              </RecipeCard>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={!!toDelete}
        title="Delete this recipe?"
        text={toDelete ? `"${toDelete.title}" will be removed from the community. This cannot be undone.` : ''}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
        busy={deleting}
      />
    </div>
  );
}
