export function Input({ className = '', invalid = false, ...props }) {
  return (
    <input
      className={`w-full rounded-md border px-3 py-2 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 ${invalid ? 'border-red-500' : 'border-slate-300'} ${className}`}
      {...props}
    />
  );
}
