export default function LoadingSpinner({ label = 'Loading…' }) {
  return (
    <div className="spinner-wrap" role="status">
      <div className="spinner-border text-green" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
