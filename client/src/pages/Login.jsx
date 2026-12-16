import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage, getFieldErrors } from '../services/api';
import { validateLogin } from '../utils/validation';
import FormInput from '../components/FormInput';
import { ErrorMessage, LoadingSpinnerInline } from '../components/Feedback';

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from || '/cook';

  const [values, setValues] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user && !submitting) return <Navigate to={redirectTo} replace />;

  const onChange = (e) => {
    setValues((v) => ({ ...v, [e.target.name]: e.target.value }));
    setErrors((er) => ({ ...er, [e.target.name]: undefined }));
    setServerError('');
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    const errs = validateLogin(values);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSubmitting(true);
    try {
      await login(values.email.trim(), values.password);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setErrors(getFieldErrors(err));
      setServerError(getErrorMessage(err));
      setSubmitting(false);
    }
  };

  return (
    <div className="container py-5">
      <div className="row justify-content-center">
        <div className="col-md-8 col-lg-5">
          <div className="surface surface-pad">
            <div className="text-center mb-4">
              <span className="brand-mark mb-3" style={{ width: 48, height: 48, fontSize: '1.4rem' }}><i className="bi bi-basket2-fill" /></span>
              <h1 className="h2 mb-1">Welcome back</h1>
              <p className="text-muted mb-0">Log in to see your fridge, saved recipes and shopping list.</p>
            </div>
            {location.state?.from && <div className="notice notice-info mb-3"><i className="bi bi-lock-fill" /><div>Please log in to continue.</div></div>}
            <form onSubmit={onSubmit} noValidate>
              <div className="mb-3"><ErrorMessage message={serverError} /></div>
              <FormInput className="mb-3" label="Email" name="email" type="email" value={values.email} onChange={onChange} error={errors.email} autoComplete="email" placeholder="you@example.com" />
              <FormInput className="mb-4" label="Password" name="password" type="password" value={values.password} onChange={onChange} error={errors.password} autoComplete="current-password" />
              <button type="submit" className="btn btn-primary w-100 btn-lg" disabled={submitting}>
                {submitting ? <LoadingSpinnerInline label="Logging in…" /> : 'Log in'}
              </button>
            </form>
            <p className="text-center text-muted mt-4 mb-0">
              New here? <Link to="/register" state={location.state} className="fw-semibold">Create an account</Link>
            </p>
          </div>
          <p className="text-center small text-muted mt-3">
            Demo account: <code>demo@fridge.app</code> / <code>Demo1234</code>
          </p>
        </div>
      </div>
    </div>
  );
}
