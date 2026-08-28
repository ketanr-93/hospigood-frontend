export default function Pagination({ page, totalPages, onChange }) {
  if (!totalPages || totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-center gap-3 py-3 text-sm">
      <button
        className="rounded border border-slate-300 px-2 py-1 disabled:opacity-40 dark:border-slate-600 dark:text-slate-300"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      >
        Prev
      </button>
      <span className="text-slate-600 dark:text-slate-400">
        Page {page} of {totalPages}
      </span>
      <button
        className="rounded border border-slate-300 px-2 py-1 disabled:opacity-40 dark:border-slate-600 dark:text-slate-300"
        disabled={page >= totalPages}
        onClick={() => onChange(page + 1)}
      >
        Next
      </button>
    </div>
  );
}
