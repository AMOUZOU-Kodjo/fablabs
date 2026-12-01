import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, MapPin, ShieldCheck, Workflow } from 'lucide-react';
import { publicApi } from '../api/index.js';
import { Alert } from '../components/common/Alert.jsx';
import { Button } from '../components/common/Button.jsx';
import { Field } from '../components/common/Field.jsx';
import { Input } from '../components/common/Input.jsx';
import { Skeleton } from '../components/common/Skeleton.jsx';
import { ArchiveCard } from '../components/public/ArchiveCard.jsx';
import { ROUTES } from '../constants/routes.js';
import { useDocumentMeta } from '../hooks/useDocumentMeta.js';
import { usePublicQuery } from '../hooks/usePublicQuery.js';
import { currentLang, formatDate } from '../utils/date.js';

const HERO_IMAGE = 'https://images.pexels.com/photos/33920046/pexels-photo-33920046.jpeg?auto=compress&cs=tinysrgb&w=1600';
const GALLERY = [
  { src: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=1200&q=80', alt: '3D printers in a fabrication lab', caption: 'Prototypage & impression 3D' },
  { src: 'https://images.unsplash.com/photo-1581092921461-eab62e97a780?auto=format&fit=crop&w=1200&q=80', alt: 'Electronics workbench', caption: 'Électronique & réparation' },
  { src: 'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?auto=format&fit=crop&w=1200&q=80', alt: 'Team collaborating on laptops', caption: 'Collaboration & formation' },
];

export function HomePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const lang = currentLang();

  useDocumentMeta(t('home.heroTitle', t('home.title')), t('home.heroSubtitle', t('home.subtitle')));

  const statsQuery = usePublicQuery(['public', 'stats'], (_params, options) => publicApi.getStats(options), {});
  const latestQuery = usePublicQuery(['public', 'archives', 'latest'], publicApi.listArchives, {
    page: 1, pageSize: 6, sort: 'publicationDate:desc', lang,
  });

  const stats = statsQuery.data?.data || {};
  const latest = Array.isArray(latestQuery.data?.data) ? latestQuery.data.data : [];
  const statItems = [
    { label: t('home.stats.archives'), value: stats.archiveCount },
    { label: t('home.stats.organizations'), value: stats.organizationCount },
    { label: t('home.stats.fablabs'), value: stats.fablabCount },
    { label: t('home.stats.events'), value: stats.eventCount },
    { label: t('home.stats.lastPublishedAt'), value: formatDate(stats.lastPublishedAt, lang) },
  ];
  const features = t('home.features', { returnObjects: true });
  const featureIcons = [ShieldCheck, MapPin, Workflow];

  function handleSearch(event) {
    event.preventDefault();
    const term = search.trim();
    navigate(term ? `${ROUTES.search}?q=${encodeURIComponent(term)}` : ROUTES.search);
  }

  return (
    <div className="space-y-12 sm:space-y-16">
      <section className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 text-white shadow-sm">
        <img src={HERO_IMAGE} alt="" className="absolute inset-0 h-full w-full object-cover opacity-45" loading="eager" />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/70 to-slate-950/30" />
        <div className="relative px-6 py-12 sm:px-10 sm:py-16 lg:px-12 lg:py-20">
          <p className="inline-flex rounded-full bg-white/10 px-3 py-1 text-xs font-medium tracking-wide text-blue-100 ring-1 ring-white/15">
            {t('home.heroBadge')}
          </p>
          <h1 className="mt-4 max-w-3xl text-3xl font-semibold tracking-tight sm:text-4xl lg:text-5xl">
            {t('home.heroTitle', t('home.title'))}
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-200 sm:text-base">
            {t('home.heroSubtitle', t('home.subtitle'))}
          </p>

          <form onSubmit={handleSearch} className="mt-8 flex max-w-2xl flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <Field label={t('filters.q')} htmlFor="home-search" className="[&_label]:text-slate-100">
                <Input id="home-search" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('home.searchPlaceholder')} className="bg-white/95 text-slate-900" />
              </Field>
            </div>
            <Button type="submit" className="sm:mb-0">{t('common.search')}</Button>
          </form>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link to={ROUTES.archives} className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500">
              {t('home.ctaPrimary', t('home.exploreArchives'))} <ArrowRight size={16} />
            </Link>
            <Link to={ROUTES.organizations} className="inline-flex items-center rounded-md bg-white/10 px-4 py-2 text-sm font-medium text-white ring-1 ring-white/20 hover:bg-white/15">
              {t('home.ctaSecondary', t('home.exploreOrganizations'))}
            </Link>
            <Link to={ROUTES.map} className="inline-flex items-center rounded-md px-4 py-2 text-sm font-medium text-slate-100 hover:bg-white/10">
              {t('home.viewMap')}
            </Link>
          </div>

          {statsQuery.isPending ? (
            <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-busy="true">
              {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-20 w-full bg-white/10" />)}
            </div>
          ) : statsQuery.error ? null : (
            <dl className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {statItems.slice(0, 4).map((item) => (
                <div key={item.label} className="rounded-xl bg-white/10 p-4 ring-1 ring-white/15 backdrop-blur">
                  <dt className="text-xs uppercase tracking-wide text-blue-100">{item.label}</dt>
                  <dd className="mt-2 text-2xl font-semibold text-white">{item.value ?? '—'}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </section>

      <section aria-labelledby="home-stats">
        <h2 id="home-stats" className="text-xl font-semibold text-slate-950">{t('home.stats.title')}</h2>
        {statsQuery.isPending ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5" aria-busy="true">
            {Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-24 w-full" />)}
          </div>
        ) : statsQuery.error ? (
          <Alert tone="danger" className="mt-4" title={statsQuery.error.message || t('common.error')}>
            <Button variant="secondary" onClick={() => statsQuery.refetch()} disabled={statsQuery.isFetching}>{t('common.retry')}</Button>
          </Alert>
        ) : (
          <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {statItems.map((item) => (
              <div key={item.label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <dt className="text-xs uppercase tracking-wide text-slate-500">{item.label}</dt>
                <dd className="mt-2 text-2xl font-semibold text-slate-950">{item.value ?? '—'}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      <section aria-labelledby="home-features">
        <h2 id="home-features" className="text-xl font-semibold text-slate-950">{t('home.featuresTitle')}</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {(Array.isArray(features) ? features : []).map((feature, i) => {
            const Icon = featureIcons[i] || ShieldCheck;
            return (
              <article key={feature.title} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="inline-flex rounded-lg bg-blue-50 p-2 text-blue-700"><Icon size={20} /></div>
                <h3 className="mt-3 font-semibold text-slate-900">{feature.title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{feature.desc}</p>
              </article>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="home-gallery">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="home-gallery" className="text-xl font-semibold text-slate-950">{t('home.galleryTitle')}</h2>
            <p className="mt-1 text-sm text-slate-600">{t('home.gallerySubtitle')}</p>
          </div>
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {GALLERY.map((img) => (
            <figure key={img.src} className="group overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <img src={img.src} alt={img.alt} loading="lazy" className="h-56 w-full object-cover transition duration-300 group-hover:scale-[1.02]" />
              <figcaption className="px-4 py-3 text-sm font-medium text-slate-700">{img.caption}</figcaption>
            </figure>
          ))}
        </div>
        <p className="mt-3 text-xs text-slate-500">Photos: Pexels / Unsplash (licences libres).</p>
      </section>

      <section aria-labelledby="home-latest">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="home-latest" className="text-xl font-semibold text-slate-950">{t('home.latestTitle')}</h2>
          <Link to={ROUTES.archives} className="text-sm font-medium text-blue-700 hover:underline">{t('home.exploreArchives')}</Link>
        </div>
        {latestQuery.isPending ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
            {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-80 w-full" />)}
          </div>
        ) : latestQuery.error ? (
          <Alert tone="danger" className="mt-4" title={latestQuery.error.message || t('common.error')}>
            <Button variant="secondary" onClick={() => latestQuery.refetch()} disabled={latestQuery.isFetching}>{t('common.retry')}</Button>
          </Alert>
        ) : latest.length === 0 ? (
          <p className="mt-4 rounded-lg border border-slate-200 bg-white p-6 text-slate-600">{t('common.empty')}</p>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {latest.map((archive) => <ArchiveCard key={archive.id} archive={archive} lang={lang} />)}
          </div>
        )}
      </section>
    </div>
  );
}
