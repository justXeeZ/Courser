export function ModalLoadingFallback() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--backdrop-modal)] p-4"
    >
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-1)] px-4 py-2.5 text-sm font-medium text-[var(--text-secondary)] shadow-lg">
        Loading…
      </div>
    </div>
  );
}
