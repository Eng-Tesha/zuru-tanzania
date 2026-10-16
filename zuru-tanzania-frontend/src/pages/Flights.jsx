import { Link } from 'react-router-dom';

export default function Flights() {
  return (
    <main className="mx-auto min-h-screen max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <Link
          to="/"
          className="text-sm font-medium text-green-700 hover:underline"
        >
          ← Back to Home
        </Link>

        <h1 className="mt-5 text-3xl font-bold tracking-tight text-gray-900">
          Find Flights
        </h1>

        <p className="mt-3 max-w-2xl text-gray-600">
          Explore flight options for your next trip to Tanzania.
          Plan your journey and discover destinations across the country.
        </p>
      </div>

      <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <h2 className="text-xl font-semibold text-gray-900">
          Plan Your Journey
        </h2>

        <p className="mt-2 text-gray-600">
          Flight search and booking options will be available here when
          the flight service is connected.
        </p>

        <Link
          to="/destinations"
          className="mt-5 inline-block rounded-lg bg-green-700 px-5 py-3 font-semibold text-white hover:bg-green-800"
        >
          Explore Destinations
        </Link>
      </section>
    </main>
  );
}
