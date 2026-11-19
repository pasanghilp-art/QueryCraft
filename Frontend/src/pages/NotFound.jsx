import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="container" style={{ padding: '4rem 1.25rem' }}>
      <h1>Page not found</h1>
      <p className="hint" style={{ margin: '0.75rem 0 1.5rem' }}>
        The page you are looking for does not exist or has moved.
      </p>
      <Link className="btn btn-primary" to="/admin">
        Go to surveys
      </Link>
    </div>
  );
}
