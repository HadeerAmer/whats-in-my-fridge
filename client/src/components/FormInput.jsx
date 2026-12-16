// A labelled Bootstrap input with an error message underneath (is-invalid / invalid-feedback).
// Use as="select" or as="textarea" for other field types.
export default function FormInput({ label, name, error, help, as = 'input', children, className = '', inputClassName = '', ...props }) {
  const id = props.id || `field-${name}`;
  const Tag = as;
  const base = as === 'select' ? 'form-select' : 'form-control';
  return (
    <div className={className}>
      {label && <label htmlFor={id} className="form-label">{label}</label>}
      <Tag
        id={id}
        name={name}
        className={`${base} ${error ? 'is-invalid' : ''} ${inputClassName}`}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : help ? `${id}-help` : undefined}
        {...props}
      >
        {children}
      </Tag>
      {error && <div id={`${id}-error`} className="invalid-feedback">{error}</div>}
      {!error && help && <div id={`${id}-help`} className="form-text">{help}</div>}
    </div>
  );
}
