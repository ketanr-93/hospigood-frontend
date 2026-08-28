import { forwardRef } from 'react';

const Select = forwardRef(function Select({ label, error, className = '', children, ...props }, ref) {
  return (
    <label className="block text-sm">
      {label && <span className="mb-1 block font-medium text-slate-700 dark:text-slate-300">{label}</span>}
      <select
        ref={ref}
        className={`w-full rounded-md border bg-white px-3 py-2 text-sm text-slate-900 outline-none transition-colors focus:border-brand-500 focus:ring-1 focus:ring-brand-500 dark:bg-slate-800 dark:text-slate-100 ${
          error ? 'border-red-400' : 'border-slate-300 dark:border-slate-600'
        } ${className}`}
        {...props}
      >
        {children}
      </select>
      {error && <span className="mt-1 block text-xs text-red-600 dark:text-red-400">{error}</span>}
    </label>
  );
});

export default Select;
