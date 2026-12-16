// Share a new recipe, or edit your own (/share/:id/edit).
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { getErrorMessage, getFieldErrors } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import useMeta from '../utils/useMeta';
import { validateRecipe } from '../utils/validation';
import FormInput from '../components/FormInput';
import { IngredientAutocomplete } from '../components/IngredientInput';
import LoadingSpinner from '../components/LoadingSpinner';
import { EmptyState, ErrorMessage, LoadingSpinnerInline, PageHeader } from '../components/Feedback';

const newRow = () => ({ key: Math.random().toString(36).slice(2), name: '', quantity: '', unit: '', isOptional: false });
const EMPTY = {
  title: '', description: '', category: '', prepTime: '', difficulty: '', servings: '',
  ingredients: [newRow(), newRow()], instructions: '', imageUrl: '',
};

export default function ShareRecipe() {
  const { id } = useParams(); // present when editing
  const isEdit = !!id;
  const { user } = useAuth();
  const navigate = useNavigate();
  const showToast = useToast();
  const { categories, units, difficulties } = useMeta();

  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(isEdit);
  const [loadError, setLoadError] = useState('');
  const [imgOk, setImgOk] = useState(true);

  // Editing: load the recipe and check it belongs to the current user.
  useEffect(() => {
    if (!isEdit) { setValues({ ...EMPTY, ingredients: [newRow(), newRow()] }); return; }
    setLoading(true);
    api.get(`/recipes/${id}`)
      .then((res) => {
        const r = res.data.recipe;
        if (r.source !== 'user' || r.authorId !== user.id) { setLoadError('You can only edit recipes you shared yourself.'); return; }
        setValues({
          title: r.title, description: r.description || '', category: r.category || '', prepTime: String(r.prepTime ?? ''),
          difficulty: r.difficulty || '', servings: String(r.servings ?? ''), instructions: r.instructions, imageUrl: r.imageUrl || '',
          ingredients: r.ingredients.map((i) => ({ ...newRow(), name: i.name, quantity: i.quantity ?? '', unit: i.unit || '', isOptional: i.isOptional })),
        });
      })
      .catch((err) => setLoadError(getErrorMessage(err, 'Could not load this recipe.')))
      .finally(() => setLoading(false));
  }, [id, isEdit, user.id]);

  const setField = (name, value) => {
    setValues((v) => ({ ...v, [name]: value }));
    setErrors((e) => ({ ...e, [name]: undefined }));
    setServerError('');
    if (name === 'imageUrl') setImgOk(true);
  };
  const onChange = (e) => setField(e.target.name, e.target.value);

  const updateRow = (key, patch) => {
    setValues((v) => ({ ...v, ingredients: v.ingredients.map((r) => (r.key === key ? { ...r, ...patch } : r)) }));
    setErrors((e) => ({ ...e, ingredients: undefined }));
  };
  const addRow = () => setValues((v) => ({ ...v, ingredients: [...v.ingredients, newRow()] }));
  const removeRow = (key) => setValues((v) => ({ ...v, ingredients: v.ingredients.filter((r) => r.key !== key) }));

  const onSubmit = async (e) => {
    e.preventDefault();
    const errs = validateRecipe(values);
    setErrors(errs);
    if (Object.keys(errs).length) {
      setServerError('Please fix the highlighted fields.');
      return;
    }
    setSubmitting(true);
    setServerError('');
    const payload = {
      ...values,
      prepTime: Number(values.prepTime),
      servings: Number(values.servings),
      ingredients: values.ingredients.filter((r) => r.name.trim()).map((r) => ({
        name: r.name.trim().toLowerCase(),
        quantity: r.quantity === '' ? null : Number(r.quantity),
        unit: r.quantity === '' ? null : (r.unit || null),
        isOptional: r.isOptional,
      })),
    };
    try {
      const res = isEdit ? await api.put(`/community/${id}`, payload) : await api.post('/community', payload);
      showToast(isEdit ? 'Recipe updated.' : 'Thanks for sharing! Your recipe is now live.');
      navigate(`/recipes/${res.data.recipe.id}`);
    } catch (err) {
      setErrors(getFieldErrors(err));
      setServerError(getErrorMessage(err));
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading recipe…" />;
  if (loadError) {
    return <div className="container py-5"><EmptyState icon="bi-shield-lock" title="Cannot edit this recipe" text={loadError} actionLabel="Go to Community" actionTo="/community" /></div>;
  }

  const instructionsLen = values.instructions.trim().length;

  return (
    <div className="container pb-5">
      <PageHeader
        eyebrow={<><i className="bi bi-plus-circle" /> Community</>}
        title={isEdit ? 'Edit your recipe' : 'Share a recipe'}
        text={isEdit ? 'Update the details of your recipe.' : 'Share a dish you love. It will appear in the Community and in recipe matching for everyone.'}
      />

      <form onSubmit={onSubmit} noValidate>
        <div className="row g-4">
          <div className="col-lg-8">
            <div className="surface surface-pad mb-4">
              <h2 className="h5 mb-3">The basics</h2>
              <FormInput className="mb-3" label="Title" name="title" value={values.title} onChange={onChange} error={errors.title} maxLength={100} placeholder="e.g. Grandma's lentil soup" />
              <FormInput className="mb-3" as="textarea" rows={2} label="Short description (optional)" name="description" value={values.description} onChange={onChange} error={errors.description} maxLength={500} placeholder="What makes this dish special?" />
              <div className="row g-3">
                <FormInput className="col-sm-6 col-md-3" as="select" label="Category" name="category" value={values.category} onChange={onChange} error={errors.category}>
                  <option value="">Choose…</option>
                  {categories.map((c) => <option key={c} value={c}>{c}</option>)}
                </FormInput>
                <FormInput className="col-sm-6 col-md-3" as="select" label="Difficulty" name="difficulty" value={values.difficulty} onChange={onChange} error={errors.difficulty}>
                  <option value="">Choose…</option>
                  {difficulties.map((d) => <option key={d} value={d}>{d}</option>)}
                </FormInput>
                <FormInput className="col-sm-6 col-md-3" label="Prep time (min)" name="prepTime" type="number" min="1" max="600" inputMode="numeric" value={values.prepTime} onChange={onChange} error={errors.prepTime} />
                <FormInput className="col-sm-6 col-md-3" label="Servings" name="servings" type="number" min="1" max="20" inputMode="numeric" value={values.servings} onChange={onChange} error={errors.servings} />
              </div>
            </div>

            <div className="surface surface-pad mb-4">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <h2 className="h5 mb-0">Ingredients</h2>
                <span className="small text-muted">{values.ingredients.filter((r) => r.name.trim()).length} added</span>
              </div>
              <p className="small text-muted">At least two. Mark ingredients that are nice to have but not essential as optional.</p>
              <div className="d-none d-md-grid ing-row small fw-semibold text-muted mb-1">
                <span>Ingredient</span><span>Quantity</span><span>Unit</span><span>Optional</span><span style={{ width: 38 }} />
              </div>
              <div className="d-flex flex-column gap-2">
                {values.ingredients.map((row, idx) => (
                  <div className="ing-row" key={row.key}>
                    <IngredientAutocomplete value={row.name} onChange={(v) => updateRow(row.key, { name: v })} placeholder={`Ingredient ${idx + 1}`} ariaLabel={`Ingredient ${idx + 1} name`} />
                    <input type="number" className="form-control" min="0" step="any" placeholder="Qty" aria-label={`Ingredient ${idx + 1} quantity`} value={row.quantity} onChange={(e) => updateRow(row.key, { quantity: e.target.value })} />
                    <select className="form-select" aria-label={`Ingredient ${idx + 1} unit`} value={row.unit} onChange={(e) => updateRow(row.key, { unit: e.target.value })}>
                      <option value="">Unit</option>
                      {units.map((u) => <option key={u} value={u}>{u}</option>)}
                    </select>
                    <div className="form-check mb-0">
                      <input className="form-check-input" type="checkbox" id={`opt-${row.key}`} checked={row.isOptional} onChange={(e) => updateRow(row.key, { isOptional: e.target.checked })} />
                      <label className="form-check-label small d-md-none" htmlFor={`opt-${row.key}`}>Optional</label>
                    </div>
                    <button type="button" className="btn btn-sm btn-outline-danger btn-icon" onClick={() => removeRow(row.key)} disabled={values.ingredients.length <= 2} aria-label={`Remove ingredient ${idx + 1}`} title="Remove row">
                      <i className="bi bi-x-lg" />
                    </button>
                  </div>
                ))}
              </div>
              {errors.ingredients && <div className="invalid-feedback d-block mt-2">{errors.ingredients}</div>}
              <button type="button" className="btn btn-soft btn-sm mt-3" onClick={addRow}><i className="bi bi-plus-lg me-1" />Add ingredient</button>
            </div>

            <div className="surface surface-pad">
              <h2 className="h5 mb-3">Preparation steps</h2>
              <FormInput
                as="textarea" rows={8} label="Instructions" name="instructions" value={values.instructions} onChange={onChange} error={errors.instructions}
                placeholder={'Write one step per line, for example:\nChop the onion and garlic.\nFry them in olive oil for 5 minutes.'}
                help={`One step per line. ${instructionsLen < 20 ? `${20 - instructionsLen} more characters needed.` : `${values.instructions.split(/\n/).filter((s) => s.trim()).length} steps.`}`}
              />
            </div>
          </div>

          <div className="col-lg-4">
            <div className="surface surface-pad filter-panel">
              <h2 className="h5 mb-3">Photo</h2>
              <FormInput label="Image URL" name="imageUrl" type="url" value={values.imageUrl} onChange={onChange} error={errors.imageUrl} placeholder="https://…" help="Paste a link to a photo of your dish." />
              {/^https?:\/\/\S+$/i.test(values.imageUrl.trim()) && (
                <div className="mt-3">
                  {imgOk ? <img src={values.imageUrl.trim()} alt="Preview" className="img-preview" onError={() => setImgOk(false)} />
                    : <div className="small text-orange"><i className="bi bi-exclamation-triangle me-1" />This image could not be loaded. Check the link.</div>}
                </div>
              )}
              <hr className="my-4" />
              {serverError && <div className="mb-3"><ErrorMessage message={serverError} /></div>}
              <button type="submit" className="btn btn-primary btn-lg w-100" disabled={submitting}>
                {submitting ? <LoadingSpinnerInline label={isEdit ? 'Saving…' : 'Publishing…'} /> : isEdit ? 'Save changes' : 'Publish recipe'}
              </button>
              <Link to={isEdit ? `/recipes/${id}` : '/community'} className="btn btn-link w-100 mt-2 text-muted">Cancel</Link>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
