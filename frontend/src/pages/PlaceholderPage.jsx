export function PlaceholderPage({ title, description }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-8">
      <h1 className="text-2xl font-semibold tracking-tight text-slate-950">{title}</h1>
      <p className="mt-3 max-w-2xl text-slate-600">
        {description || 'Cette page sera implémentée dans une prochaine étape.'}
      </p>
    </section>
  );
}
