import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSaved } from '../context/SavedContext';
import { useToast } from '../context/ToastContext';
import { RecipeImage } from '../components/RecipeCard';
import LoadingSpinner from '../components/LoadingSpinner';
import { ConfirmDialog, EmptyState, ErrorMessage, Notice } from '../components/Feedback';

const SOURCE_TEXT = {
  seed: { label: 'Our Kitchen', icon: 'bi-house-heart-fill', text: 'A tested recipe from the What\'s in My Fridge? team.' },
  user: { label: 'Community', icon: 'bi-people-fill', text: 'Shared by a member of our community.' },
  mealdb: { label: 'From TheMealDB', icon: 'bi-globe2', text: 'Imported from TheMealDB, a free open recipe database.' },
};

export default function RecipeDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { isSaved, toggleSave, busyId } = useSaved();
  const showToast = useToast();

  const [recipe, setRecipe] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notFound, setNotFound] = useState(false);
  const [addingMissing, setAddingMissing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = () => {
    setLoading(true);
    setError('');
    setNotFound(false);
    api.get(`/recipes/${id}`)
      .then((res) => setRecipe(res.data.recipe))
      .catch((err) => (err.response?.status === 404 ? setNotFound(true) : setError(getErrorMessage(err))))
      .finally(() => setLoading(false));
  };
  // Reload when the id or the logged-in user changes (fridge info is per user).
  useEffect(load, [id, user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const goBack = () => (window.history.length > 1 ? navigate(-1) : navigate('/recipes'));

  if (loading) return <LoadingSpinner label="Loading recipe…" />;
  if (notFound) {
    return <div className="container py-5"><EmptyState icon="bi-journal-x" title="Recipe not found" text="This recipe may have been deleted." actionLabel="Browse recipes" actionTo="/recipes" /></div>;
  }
  if (error) return <div className="container py-5"><ErrorMessage message={error} onRetry={load} /><button type="button" className="btn btn-light-outline mt-3" onClick={goBack}><i className="bi bi-arrow-left me-1" />Back</button></div>;
  if (!recipe) return null;

  const source = SOURCE_TEXT[recipe.source];
  const saved = isSaved(recipe.id);
  const missing = recipe.missingIngredients || [];
  const required = recipe.ingredients.filter((i) => !i.isOptional);
  const optional = recipe.ingredients.filter((i) => i.isOptional);

  const addMissing = async () => {
    setAddingMissing(true);
    try {
      const res = await api.post('/shopping', { recipeId: recipe.id });
      const { added, skipped } = res.data;
      showToast(added.length ? `Added ${added.join(', ')} to your shopping list.` : `Already on your list: ${skipped.join(', ')}.`);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setAddingMissing(false);
    }
  };

  const deleteRecipe = async () => {
    setDeleting(true);
    try {
      await api.delete(`/community/${recipe.id}`);
      showToast('Recipe deleted.');
      navigate('/community?tab=mine');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  const renderIngredient = (ing) => (
    <li key={ing.ingredientId}>
      {user ? (
        <span className={`have-icon ${ing.inFridge ? 'yes' : ing.isOptional ? 'unknown' : 'no'}`} title={ing.inFridge ? 'In your fridge' : 'Not in your fridge'}>
          <i className={`bi ${ing.inFridge ? 'bi-check-lg' : 'bi-dash'}`} />
        </span>
      ) : <span className="have-icon unknown"><i className="bi bi-dot" /></span>}
      <span className="fw-semibold">{ing.displayName}</span>
      <span className={`tag ${ing.isOptional ? 'tag-opt' : 'tag-req'}`}>{ing.isOptional ? 'Optional' : 'Required'}</span>
      <span className="qty">{ing.quantityText}</span>
    </li>
  );

  return (
    <div className="container pb-5">
      <div className="py-4">
        <button type="button" className="btn btn-light-outline btn-sm" onClick={goBack}><i className="bi bi-arrow-left me-1" />Back to recipes</button>
      </div>

      <div className="row g-4 g-lg-5 align-items-start">
        <div className="col-lg-6 detail-hero">
          <RecipeImage src={recipe.imageUrl} alt={recipe.title} />
        </div>
        <div className="col-lg-6">
          <span className={`eyebrow mb-2`}><i className={`bi ${source.icon}`} /> {source.label}</span>
          <h1 className="mb-2" style={{ fontSize: 'clamp(2rem, 4vw, 2.8rem)' }}>{recipe.title}</h1>
          {recipe.authorName && <p className="text-muted mb-2"><i className="bi bi-person me-1" />Shared by {recipe.authorName}</p>}
          {recipe.description && <p className="lead fs-6 text-muted">{recipe.description}</p>}

          <div className="fact-grid my-4">
            <div className="fact"><div className="k">Prep time</div><div className="v">{recipe.prepTime ? `${recipe.prepTime} min` : 'Not given'}</div></div>
            <div className="fact"><div className="k">Difficulty</div><div className="v">{recipe.difficulty || 'Not given'}</div></div>
            <div className="fact"><div className="k">Servings</div><div className="v">{recipe.servings || 'Not given'}</div></div>
            <div className="fact"><div className="k">Category</div><div className="v">{recipe.category || '—'}</div></div>
          </div>

          {user ? (
            <div className="d-flex flex-wrap gap-2">
              <button type="button" className={`btn ${saved ? 'btn-accent' : 'btn-primary'}`} onClick={() => toggleSave(recipe)} disabled={busyId === recipe.id}>
                <i className={`bi ${saved ? 'bi-bookmark-fill' : 'bi-bookmark'} me-2`} />{saved ? 'Saved' : 'Save recipe'}
              </button>
              {missing.length > 0 && (
                <button type="button" className="btn btn-light-outline" onClick={addMissing} disabled={addingMissing}>
                  {addingMissing ? <span className="spinner-border spinner-border-sm me-2" /> : <i className="bi bi-cart-plus me-2" />}
                  Add {missing.length} missing to shopping list
                </button>
              )}
              {recipe.isOwner && (
                <>
                  <Link to={`/share/${recipe.id}/edit`} className="btn btn-light-outline"><i className="bi bi-pencil me-2" />Edit</Link>
                  <button type="button" className="btn btn-outline-danger" onClick={() => setConfirmDelete(true)}><i className="bi bi-trash3 me-2" />Delete</button>
                </>
              )}
            </div>
          ) : (
            <Notice type="info" icon="bi-person-circle"><Link to="/login" className="fw-semibold">Log in</Link> to save this recipe and see which ingredients are already in your fridge.</Notice>
          )}
          {user && missing.length === 0 && (
            <div className="mt-3"><Notice type="success" icon="bi-check-circle-fill">Your fridge has every required ingredient. Time to cook!</Notice></div>
          )}
        </div>
      </div>

      <div className="row g-4 mt-2">
        <div className="col-lg-5">
          <div className="surface surface-pad">
            <h2 className="h4 mb-1">Ingredients</h2>
            <p className="small text-muted mb-3">
              {required.length} required{optional.length ? `, ${optional.length} optional` : ''}
              {user && ' · ticks show what is in your fridge'}
            </p>
            <ul className="ingredient-list">
              {required.map(renderIngredient)}
              {optional.map(renderIngredient)}
            </ul>
          </div>
        </div>
        <div className="col-lg-7">
          <div className="surface surface-pad">
            <h2 className="h4 mb-4">Preparation</h2>
            <ol className="steps">
              {recipe.steps.map((s, idx) => <li key={idx}>{s}</li>)}
            </ol>
            <hr />
            <p className="small text-muted mb-0">
              <i className={`bi ${source.icon} me-1`} />{source.text}
              {recipe.source === 'mealdb' && recipe.externalId && (
                <> <a href={`https://www.themealdb.com/meal/${recipe.externalId}`} target="_blank" rel="noreferrer">View on TheMealDB <i className="bi bi-box-arrow-up-right small" /></a></>
              )}
            </p>
          </div>
        </div>
      </div>

      <ConfirmDialog open={confirmDelete} title="Delete this recipe?" text="It will be removed from the community and from everyone's saved recipes. This cannot be undone." onConfirm={deleteRecipe} onCancel={() => setConfirmDelete(false)} busy={deleting} />
    </div>
  );
}
