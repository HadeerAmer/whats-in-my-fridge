import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { IngredientChips } from '../components/IngredientInput';
import RecipeCard, { RecipeImage } from '../components/RecipeCard';
import LoadingSpinner from '../components/LoadingSpinner';
import { ErrorMessage } from '../components/Feedback';

const HERO_IMAGES = [
  'https://www.themealdb.com/images/media/meals/g373701551450225.jpg',
  'https://www.themealdb.com/images/media/meals/wuyd2h1765655837.jpg',
  'https://www.themealdb.com/images/media/meals/wrpwuu1511786491.jpg',
];

const QUICK_LINKS = [
  { to: '/fridge', icon: 'bi-snow', title: 'My Fridge', text: 'Keep track of what you have' },
  { to: '/recipes', icon: 'bi-journal-richtext', title: 'Browse Recipes', text: '32+ tested recipes' },
  { to: '/shopping', icon: 'bi-cart3', title: 'Shopping List', text: 'Only buy what is missing' },
  { to: '/community', icon: 'bi-people', title: 'Community', text: 'Recipes shared by cooks' },
];

export default function Home() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [ingredients, setIngredients] = useState([]);
  const [searchError, setSearchError] = useState('');
  const [featured, setFeatured] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadFeatured = () => {
    setLoading(true);
    setError('');
    api.get('/recipes/featured')
      .then((res) => setFeatured(res.data.recipes))
      .catch((err) => setError(getErrorMessage(err, 'Could not load featured recipes.')))
      .finally(() => setLoading(false));
  };
  useEffect(loadFeatured, []);

  const findRecipes = (e) => {
    e.preventDefault();
    if (ingredients.length > 0) {
      navigate(`/cook?ingredients=${encodeURIComponent(ingredients.join(','))}`);
    } else if (user) {
      navigate('/cook?useFridge=1');
    } else {
      setSearchError('Add at least one ingredient to search.');
    }
  };

  return (
    <>
      <section className="hero">
        <div className="container">
          <div className="row align-items-center g-5">
            <div className="col-lg-6">
              <span className="eyebrow mb-3"><i className="bi bi-leaf" /> Cook more, waste less</span>
              <h1 className="mb-3">What's in <em>My Fridge?</em></h1>
              <p className="hero-lead mb-4">
                Tell us what ingredients you have and we will show you recipes you can cook right now,
                how well each one matches, and exactly what is missing.
              </p>

              <form className="surface hero-search" onSubmit={findRecipes} noValidate>
                <label className="form-label" htmlFor="home-ingredients">What do you have?</label>
                <IngredientChips
                  items={ingredients}
                  onChange={(items) => { setIngredients(items); setSearchError(''); }}
                  placeholder="e.g. chicken, rice, tomato…"
                  invalid={!!searchError}
                />
                {searchError && <div className="text-danger small mt-2">{searchError}</div>}
                <div className="d-flex flex-wrap align-items-center gap-3 mt-3">
                  <button type="submit" className="btn btn-primary btn-lg">
                    <i className="bi bi-search me-2" />Find Recipes
                  </button>
                  {user && ingredients.length === 0 && (
                    <span className="small text-muted">or search with everything in your fridge</span>
                  )}
                </div>
              </form>

              {!user && (
                <p className="mt-4 mb-0 text-muted">
                  <Link to="/register" className="fw-semibold">Create a free account</Link> to save your fridge, recipes and shopping list —
                  or <Link to="/login" className="fw-semibold">log in</Link>.
                </p>
              )}
            </div>

            <div className="col-lg-6 d-none d-md-block">
              <div className="hero-collage">
                <div className="tile t1"><RecipeImage src={HERO_IMAGES[0]} alt="Shakshuka" /></div>
                <div className="tile t2"><RecipeImage src={HERO_IMAGES[1]} alt="Chicken fried rice" /></div>
                <div className="tile t3"><RecipeImage src={HERO_IMAGES[2]} alt="Ratatouille" /></div>
                <div className="hero-badge">
                  <span className="pct">85%</span>
                  <span>Chicken Fried Rice<br /><small className="text-muted fw-normal">Missing: eggs</small></span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="container py-4">
        <div className="row g-3 g-md-4">
          {[
            { icon: 'bi-basket', color: 'green', title: '1. Add your ingredients', text: 'Type what is in your fridge, or save your fridge once and reuse it.' },
            { icon: 'bi-percent', color: 'orange', title: '2. See your matches', text: 'Every recipe shows a match percentage and the ingredients you are missing.' },
            { icon: 'bi-cart-check', color: 'green', title: '3. Cook or shop', text: 'Start cooking, or add the missing items to your shopping list in one click.' },
          ].map((s) => (
            <div className="col-md-4" key={s.title}>
              <div className="surface step-card">
                <div className={`step-icon ${s.color}`}><i className={`bi ${s.icon}`} /></div>
                <h5>{s.title}</h5>
                <p className="text-muted mb-0">{s.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="container py-5">
        <div className="d-flex justify-content-between align-items-end mb-4 gap-3">
          <div>
            <div className="eyebrow mb-1">Featured</div>
            <h2 className="section-title">Recipes to try this week</h2>
          </div>
          <Link to="/recipes" className="btn btn-light-outline btn-sm flex-shrink-0">See all <i className="bi bi-arrow-right ms-1" /></Link>
        </div>
        {loading && <LoadingSpinner label="Loading recipes…" />}
        <ErrorMessage message={error} onRetry={loadFeatured} />
        {!loading && !error && (
          <div className="row g-4">
            {featured.map((r) => (
              <div className="col-sm-6 col-lg-4" key={r.id}><RecipeCard recipe={r} /></div>
            ))}
          </div>
        )}
      </section>

      <section className="container pb-4">
        <h2 className="section-title mb-4">Explore the app</h2>
        <div className="row g-3">
          {QUICK_LINKS.map((q) => (
            <div className="col-sm-6 col-lg-3" key={q.to}>
              <Link to={q.to} className="surface quick-link">
                <span className="step-icon green mb-0"><i className={`bi ${q.icon}`} /></span>
                <span><strong className="d-block">{q.title}</strong><small className="text-muted">{q.text}</small></span>
                <i className="bi bi-arrow-right" />
              </Link>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
