
import { Link } from "react-router-dom";

export default function Logo({ compact = false }) {
  return (
    <Link
      to="/"
      aria-label="Zuru Tanzania home"
      className="inline-flex items-center gap-2 shrink-0 no-underline"
    >
      {/* Zuru travel icon */}
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 52 52"
        width="44"
        height="44"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <circle cx="26" cy="26" r="25" fill="#008F62" />

        <path
          d="M12 20H38L20 36H39"
          stroke="#FFFFFF"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        <circle cx="35" cy="12" r="4" fill="#F4C84A" />
      </svg>

      {/* Horizontal wordmark */}
      {!compact && (
        <span className="flex items-baseline whitespace-nowrap">
          <span className="text-2xl font-extrabold tracking-tight text-[#172B25]">
            Zuru
          </span>
          <span className="ml-1 text-2xl font-extrabold tracking-tight text-[#008F62]">
            Tanzania
          </span>
        </span>
      )}
    </Link>
  );
}