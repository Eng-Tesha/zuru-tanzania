import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="text-center py-28">
      <p className="font-display text-3xl font-bold mb-2">Page not found</p>
      <Link to="/" className="text-gp font-semibold hover:underline">Back home →</Link>
    </div>
  );
}
