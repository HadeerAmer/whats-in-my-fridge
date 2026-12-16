import { EmptyState } from '../components/Feedback';

export default function NotFound() {
  return (
    <div className="container py-5">
      <EmptyState icon="bi-signpost-split" title="Page not found" text="The page you are looking for does not exist or has moved." actionLabel="Back to home" actionTo="/" />
    </div>
  );
}
