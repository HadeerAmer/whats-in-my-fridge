// Recipe card used on every recipe grid (match results, browse, saved, community).
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSaved } from '../context/SavedContext';

const SOURCE = {
  seed: { label: 'Our Kitchen', icon: 'bi-house-heart-fill' },
  user: { label: 'Community', icon: 'bi-people-fill' },
  mealdb: { label: 'From TheMealDB', icon: 'bi-globe2' },
};

export function RecipeImage({ src, alt, className = '' }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return <div className={`img-fallback ${className}`} aria-label={alt}><i className="bi bi-egg-fried" /></div>;
  }
  return <img src={src} alt={alt} loading="lazy" className={className} onError={() => setFailed(true)} />;
}

function matchClass(pct) {
  if (pct >= 70) return '';
  if (pct >= 40) return 'mid';
  return 'low';
}

/**
 * Props:
 *  recipe       – summary object from the API
 *  showMatch    – show the match % badge, bar and missing ingredients (match results)
 *  onAddMissing – optional handler for "add missing ingredients to shopping list"
 *  children     – extra buttons (e.g. Edit / Delete on Community → My Recipes)
 */
export default function RecipeCard({ recipe, showMatch = false, onAddMissing, children }) {
  const { user } = useAuth();
  const { isSaved, toggleSave, busyId } = useSaved();
  const source = SOURCE[recipe.source] || SOURCE.seed;
  const detailsPath = `/recipes/${recipe.id ?? recipe.detailsId}`;
  const saved = isSaved(recipe.id);
  const busy = busyId === (recipe.id ?? recipe.detailsId);
  const hasMatch = showMatch && typeof recipe.matchPercentage === 'number';

  return (
    <article className="surface recipe-card">
      <Link to={detailsPath} className="recipe-img d-block" tabIndex={-1} aria-hidden="true">
        <RecipeImage src={recipe.imageUrl} alt={recipe.title} />
        <span className={`source-badge ${recipe.source}`}><i className={`bi ${source.icon}`} />{source.label}</span>
        {hasMatch && <span className={`match-badge ${matchClass(recipe.matchPercentage)}`}>{recipe.matchPercentage}%</span>}
      </Link>

      <div className="recipe-body">
        <h3 className="recipe-title"><Link to={detailsPath}>{recipe.title}</Link></h3>
        <div className="recipe-meta">
          {recipe.prepTime ? <span><i className="bi bi-clock" />{recipe.prepTime} min</span> : null}
          {recipe.category && <span><i className="bi bi-tag" />{recipe.category}</span>}
          {recipe.difficulty && <span><i className="bi bi-bar-chart" />{recipe.difficulty}</span>}
          {recipe.authorName && <span><i className="bi bi-person" />{recipe.authorName}</span>}
        </div>

        {hasMatch && (
          <>
            <div className="match-bar" aria-label={`${recipe.matchPercentage}% match`}><span style={{ width: `${recipe.matchPercentage}%` }} /></div>
            {recipe.missingIngredients.length > 0 ? (
              <div>
                <div className="missing-label">Missing {recipe.missingIngredients.length}:</div>
                <div className="chip-box">
                  {recipe.missingIngredients.slice(0, 5).map((m) => <span key={m} className="chip chip-missing">{m}</span>)}
                  {recipe.missingIngredients.length > 5 && <span className="chip chip-missing">+{recipe.missingIngredients.length - 5} more</span>}
                </div>
              </div>
            ) : (
              <div className="small fw-semibold text-green"><i className="bi bi-check-circle-fill me-1" />You have everything you need!</div>
            )}
          </>
        )}

        {recipe.matchedIngredients && (
          <div className="small text-muted">
            <i className="bi bi-check2-circle me-1 text-green" />
            Uses your {recipe.matchedIngredients.join(', ')}
          </div>
        )}

        <div className="recipe-actions">
          <Link to={detailsPath} className="btn btn-sm btn-outline-primary">View details</Link>
          {user && (
            <button
              type="button"
              className={`btn btn-sm btn-light-outline btn-icon save-btn ${saved ? 'saved' : ''}`}
              onClick={() => toggleSave(recipe)}
              disabled={busy}
              aria-label={saved ? 'Remove from saved' : 'Save recipe'}
              title={saved ? 'Remove from saved' : 'Save recipe'}
            >
              {busy ? <span className="spinner-border spinner-border-sm" /> : <i className={`bi ${saved ? 'bi-bookmark-fill' : 'bi-bookmark'}`} />}
            </button>
          )}
          {user && onAddMissing && hasMatch && recipe.missingIngredients.length > 0 && (
            <button type="button" className="btn btn-sm btn-light-outline btn-icon" onClick={() => onAddMissing(recipe)} title="Add missing ingredients to shopping list" aria-label="Add missing ingredients to shopping list">
              <i className="bi bi-cart-plus" />
            </button>
          )}
          {children}
        </div>
      </div>
    </article>
  );
}
