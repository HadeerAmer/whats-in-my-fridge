import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage, getFieldErrors } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { validateContact } from '../utils/validation';
import FormInput from '../components/FormInput';
import { ErrorMessage, LoadingSpinnerInline, Notice } from '../components/Feedback';

const FEATURES = [
  { icon: 'bi-snow', title: 'My Fridge', text: 'Store your ingredients with quantities and expiry dates.' },
  { icon: 'bi-percent', title: 'Smart matching', text: 'Every recipe gets a match percentage and a list of missing items.' },
  { icon: 'bi-cart3', title: 'Shopping list', text: 'Add a recipe\'s missing ingredients with one click.' },
  { icon: 'bi-globe2', title: 'TheMealDB', text: 'Hundreds of extra recipes from an open recipe database.' },
  { icon: 'bi-bookmark-heart', title: 'Saved recipes', text: 'Build your own personal cookbook.' },
  { icon: 'bi-people', title: 'Community', text: 'Share your own recipes and discover others.' },
];

const MAX = 1000;

export default function AboutContact() {
  const { user } = useAuth();
  const [values, setValues] = useState({ name: user?.name || '', email: user?.email || '', subject: '', message: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Pre-fill name and email once the logged-in user is known (it loads after a page refresh).
  useEffect(() => {
    if (user) setValues((v) => ({ ...v, name: v.name || user.name, email: v.email || user.email }));
  }, [user]);

  const onChange = (e) => {
    setValues((v) => ({ ...v, [e.target.name]: e.target.value }));
    setErrors((er) => ({ ...er, [e.target.name]: undefined }));
    setServerError('');
    setSuccess('');
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    const errs = validateContact(values);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSubmitting(true);
    try {
      const res = await api.post('/contact', values);
      setSuccess(res.data.message);
      setValues((v) => ({ ...v, subject: '', message: '' }));
    } catch (err) {
      setErrors(getFieldErrors(err));
      setServerError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const len = values.message.trim().length;
  const counterClass = len > MAX || (len > 0 && len < 10) ? 'text-danger' : len > MAX - 100 ? 'text-orange' : 'text-muted';

  return (
    <div className="container pb-5">
      <header className="page-header">
        <div className="eyebrow mb-2"><i className="bi bi-info-circle" /> About</div>
        <h1>Cook with what you have</h1>
        <p>What's in My Fridge? helps you turn the ingredients already in your kitchen into a meal — so you spend less, waste less and still eat well.</p>
      </header>

      <div className="row g-4 mb-5">
        <div className="col-lg-6">
          <div className="surface surface-pad h-100">
            <h2 className="h4">How matching works</h2>
            <p className="text-muted">For every recipe we compare its <strong>required</strong> ingredients with the ingredients you selected:</p>
            <div className="formula my-3">Match % = required ingredients you have ÷ all required ingredients × 100</div>
            <ul className="text-muted mb-0 ps-3">
              <li className="mb-2">Optional ingredients (like a garnish) never lower your score.</li>
              <li className="mb-2">Staples you tick — salt, pepper, oil, sugar — count as available.</li>
              <li className="mb-2">Results are ranked by match %, then by the shortest preparation time.</li>
              <li>When few of our recipes match, we also look up ideas on TheMealDB. If it is offline, you still get all of our own recipes.</li>
            </ul>
          </div>
        </div>
        <div className="col-lg-6">
          <div className="surface surface-pad h-100">
            <h2 className="h4">Why it matters</h2>
            <p className="text-muted">
              A large share of the food bought by households ends up in the bin — often because we forget what we have
              or do not know what to make with it. That wastes money and the water, energy and land used to produce it.
            </p>
            <div className="d-flex flex-column gap-3 mt-3">
              <div className="d-flex gap-3"><span className="feature-icon"><i className="bi bi-piggy-bank" /></span><div><strong>Save money</strong><div className="text-muted small">Use what you already paid for and only buy what is missing.</div></div></div>
              <div className="d-flex gap-3"><span className="feature-icon"><i className="bi bi-calendar-check" /></span><div><strong>Use food before it expires</strong><div className="text-muted small">Expiry dates in My Fridge remind you what to cook first.</div></div></div>
              <div className="d-flex gap-3"><span className="feature-icon"><i className="bi bi-tree" /></span><div><strong>Help the planet</strong><div className="text-muted small">Less food waste means fewer emissions from landfill.</div></div></div>
            </div>
          </div>
        </div>
      </div>

      <h2 className="section-title mb-3">Main features</h2>
      <div className="row g-3 mb-5">
        {FEATURES.map((f) => (
          <div className="col-sm-6 col-lg-4" key={f.title}>
            <div className="surface p-3 d-flex gap-3 h-100">
              <span className="feature-icon"><i className={`bi ${f.icon}`} /></span>
              <div><strong>{f.title}</strong><div className="text-muted small">{f.text}</div></div>
            </div>
          </div>
        ))}
      </div>

      <section id="contact" className="row g-4" style={{ scrollMarginTop: 90 }}>
        <div className="col-lg-4">
          <div className="eyebrow mb-2"><i className="bi bi-envelope" /> Contact</div>
          <h2 className="section-title">Get in touch</h2>
          <p className="text-muted">Found a bug, have a recipe idea or feedback about the project? Send us a message and the team will read it.</p>
          <p className="text-muted small mb-0">Prefer to cook? <Link to="/cook">Find a recipe</Link> instead.</p>
        </div>
        <div className="col-lg-8">
          <form className="surface surface-pad" onSubmit={onSubmit} noValidate>
            {success && <div className="mb-3"><Notice type="success" icon="bi-check-circle-fill">{success}</Notice></div>}
            {serverError && <div className="mb-3"><ErrorMessage message={serverError} /></div>}
            <div className="row g-3">
              <FormInput className="col-md-6" label="Name" name="name" value={values.name} onChange={onChange} error={errors.name} autoComplete="name" maxLength={100} />
              <FormInput className="col-md-6" label="Email" name="email" type="email" value={values.email} onChange={onChange} error={errors.email} autoComplete="email" />
              <FormInput className="col-12" label="Subject" name="subject" value={values.subject} onChange={onChange} error={errors.subject} maxLength={150} />
              <div className="col-12">
                <FormInput as="textarea" rows={6} label="Message" name="message" value={values.message} onChange={onChange} error={errors.message} />
                <div className={`small text-end mt-1 ${counterClass}`} aria-live="polite">{len} / {MAX} characters{len > 0 && len < 10 ? ' (minimum 10)' : ''}</div>
              </div>
            </div>
            <button type="submit" className="btn btn-primary btn-lg mt-3" disabled={submitting}>
              {submitting ? <LoadingSpinnerInline label="Sending…" /> : <><i className="bi bi-send me-2" />Send message</>}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
