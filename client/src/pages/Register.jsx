import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getErrorMessage, getFieldErrors } from '../services/api';
import { validateRegister } from '../utils/validation';
import FormInput from '../components/FormInput';
import { ErrorMessage, LoadingSpinnerInline } from '../components/Feedback';

export default function Register() {
  const { user, register } = useAuth();
  const showToast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from || '/fridge';

  const [values, setValues] = useState({ name: '', email: '', password: '', confirmPassword: '' });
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
    const errs = validateRegister(values);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSubmitting(true);
    try {
      const u = await register({ ...values, name: values.name.trim(), email: values.email.trim() });
      showToast(`Welcome, ${u.name.split(' ')[0]}! Start by adding what is in your fridge.`);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setErrors(getFieldErrors(err));
      setServerError(getErrorMessage(err));
      setSubmitting(false);
    }
  };

  const pw = values.password;
  const checks = [
    { ok: pw.length >= 8, label: '8+ characters' },
    { ok: /[A-Za-z]/.test(pw), label: 'a letter' },
    { ok: /\d/.test(pw), label: 'a number' },
  ];

  return (
    <div className="container py-5">
      <div className="row justify-content-center">
        <div className="col-md-8 col-lg-5">
          <div className="surface surface-pad">
            <div className="text-center mb-4">
              <h1 className="h2 mb-1">Create your account</h1>
              <p className="text-muted mb-0">Save your fridge, favourite recipes and shopping list.</p>
            </div>
            <form onSubmit={onSubmit} noValidate>
              <div className="mb-3"><ErrorMessage message={serverError} /></div>
              <FormInput className="mb-3" label="Full name" name="name" value={values.name} onChange={onChange} error={errors.name} autoComplete="name" maxLength={50} />
              <FormInput className="mb-3" label="Email" name="email" type="email" value={values.email} onChange={onChange} error={errors.email} autoComplete="email" placeholder="you@example.com" />
              <FormInput className="mb-2" label="Password" name="password" type="password" value={values.password} onChange={onChange} error={errors.password} autoComplete="new-password" />
              <div className="d-flex flex-wrap gap-3 small mb-3">
                {checks.map((c) => (
                  <span key={c.label} className={c.ok ? 'text-green' : 'text-muted'}>
                    <i className={`bi ${c.ok ? 'bi-check-circle-fill' : 'bi-circle'} me-1`} />{c.label}
                  </span>
                ))}
              </div>
              <FormInput className="mb-4" label="Confirm password" name="confirmPassword" type="password" value={values.confirmPassword} onChange={onChange} error={errors.confirmPassword} autoComplete="new-password" />
              <button type="submit" className="btn btn-primary w-100 btn-lg" disabled={submitting}>
                {submitting ? <LoadingSpinnerInline label="Creating account…" /> : 'Create account'}
              </button>
            </form>
            <p className="text-center text-muted mt-4 mb-0">
              Already have an account? <Link to="/login" state={location.state} className="fw-semibold">Log in</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
