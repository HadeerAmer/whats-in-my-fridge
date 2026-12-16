import { useEffect, useState } from 'react';
import api, { getErrorMessage } from '../services/api';
import { useSaved } from '../context/SavedContext';
import RecipeCard from '../components/RecipeCard';
import LoadingSpinner from '../components/LoadingSpinner';
import { EmptyState, ErrorMessage, PageHeader } from '../components/Feedback';

export default function SavedRecipes() {
  const { isSaved, toggleSave, busyId } = useSaved();
  const [recipes, setRecipes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    setError('');
    api.get('/saved')
      .then((res) => setRecipes(res.data.recipes))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  // "Remove" un-saves the recipe and takes it off this page.
  const remove = async (recipe) => {
    if (!isSaved(recipe.id)) { setRecipes((list) => list.filter((r) => r.id !== recipe.id)); return; }
    const id = await toggleSave(recipe);
    if (id) setRecipes((list) => list.filter((r) => r.id !== recipe.id));
  };
  const visible = recipes;

  return (
    <div className="container pb-5">
      <PageHeader eyebrow={<><i className="bi bi-bookmark-heart" /> My Kitchen</>} title="Saved recipes" text="Your personal cookbook. Save any recipe to find it again quickly." />
      {loading ? <LoadingSpinner label="Loading saved recipes…" /> : error ? <ErrorMessage message={error} onRetry={load} /> : visible.length === 0 ? (
        <div className="surface">
          <EmptyState icon="bi-bookmark-heart" title="No saved recipes yet" text="Tap the bookmark on any recipe to save it here." actionLabel="Browse recipes" actionTo="/recipes" />
        </div>
      ) : (
        <>
          <p className="text-muted small mb-3">{visible.length} saved recipe{visible.length > 1 ? 's' : ''}</p>
          <div className="row g-4">
            {visible.map((r) => (
              <div className="col-sm-6 col-lg-4 col-xl-3" key={r.id}>
                <RecipeCard recipe={r}>
                  <button type="button" className="btn btn-sm btn-link text-danger ms-auto px-0" onClick={() => remove(r)} disabled={busyId === r.id}>Remove</button>
                </RecipeCard>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
