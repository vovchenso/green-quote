/** Live region for a form-level error, so screen readers announce it when it appears. */
export function FormAlert({ message }: { message?: string }) {
  return (
    <div role="alert" aria-live="assertive">
      {message && <p className="rounded-md bg-red-50 p-3 text-red-800">{message}</p>}
    </div>
  );
}
