import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="app-footer">
      <div className="container">
        <div className="row g-4">
          <div className="col-lg-4">
            <Link to="/" className="brand mb-3">
              <span className="brand-mark"><i className="bi bi-basket2-fill" /></span>
              What's in My Fridge?
            </Link>
            <p className="mt-3 small mb-0" style={{ maxWidth: 320 }}>
              Cook with what you already have, waste less food and discover new favourite recipes.
            </p>
          </div>
          <div className="col-6 col-md-4 col-lg-2">
            <h6>Cook</h6>
            <ul className="list-unstyled">
              <li><Link to="/cook">What Can I Cook?</Link></li>
              <li><Link to="/recipes">Browse Recipes</Link></li>
              <li><Link to="/community">Community</Link></li>
            </ul>
          </div>
          <div className="col-6 col-md-4 col-lg-2">
            <h6>My Kitchen</h6>
            <ul className="list-unstyled">
              <li><Link to="/fridge">My Fridge</Link></li>
              <li><Link to="/shopping">Shopping List</Link></li>
              <li><Link to="/saved">Saved Recipes</Link></li>
              <li><Link to="/share">Share a Recipe</Link></li>
            </ul>
          </div>
          <div className="col-6 col-md-4 col-lg-2">
            <h6>Account</h6>
            <ul className="list-unstyled">
              <li><Link to="/login">Log in</Link></li>
              <li><Link to="/register">Create account</Link></li>
            </ul>
          </div>
          <div className="col-6 col-md-4 col-lg-2">
            <h6>About</h6>
            <ul className="list-unstyled">
              <li><Link to="/about">How it works</Link></li>
              <li><Link to="/about#contact">Contact us</Link></li>
            </ul>
          </div>
        </div>
        <hr className="border-secondary opacity-25 my-4" />
        <div className="d-flex flex-column flex-md-row justify-content-between gap-2 small">
          <span>© {new Date().getFullYear()} What's in My Fridge? — University project</span>
          <span>Extra recipes provided by <a href="https://www.themealdb.com" target="_blank" rel="noreferrer">TheMealDB</a></span>
        </div>
      </div>
    </footer>
  );
}
