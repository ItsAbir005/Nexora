import { CloudOff, RotateCcw } from "lucide-react";
export default function ConnectionState({ onRetry }: { onRetry: () => void }) {
  return (
    <section className="nx-panel nx-connection" role="alert">
      <span className="nx-connection-icon">
        <CloudOff size={28} />
      </span>
      <h2>Let's get you back in flow.</h2>
      <p>
        We couldn't reach your workspace. Your data hasn't been changed. Check
        your connection and API configuration, then try again.
      </p>
      <button className="nx-button primary" onClick={onRetry}>
        <RotateCcw size={14} />
        Try again
      </button>
    </section>
  );
}
