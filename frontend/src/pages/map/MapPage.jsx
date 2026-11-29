import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CircleMarker, MapContainer, Popup, TileLayer, Tooltip } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { publicApi } from '../../api/public.js';
import { Badge, Button, Field, Input } from '../../components/common/index.js';
import { Alert } from '../../components/common/Alert.jsx';
import { QueryState } from '../../components/public/QueryState.jsx';
import { archivePath, organizationPath } from '../../constants/routes.js';
import { useDocumentMeta } from '../../hooks/useDocumentMeta.js';
import { usePublicQuery } from '../../hooks/usePublicQuery.js';
import { useUrlFilters } from '../../hooks/useUrlFilters.js';

const DEFAULT_CENTER = [8.6195, 0.8248];
const TYPE_OPTIONS = ['organization', 'archive'];
const SELECT_CLASS =
  'w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-blue-500';
const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

function pointPath(point) {
  return point.type === 'organization' ? organizationPath(point.id) : archivePath(point.id);
}

function pointLabel(point, t) {
  return point.type === 'organization' ? t('map.organizationPoint') : t('map.archivePoint');
}

function pointLinkLabel(point, t) {
  return point.type === 'organization' ? t('map.openOrganization') : t('map.openArchive');
}

export function MapPage() {
  const { t } = useTranslation();
  useDocumentMeta(t('map.title'), t('map.description'));

  const { filters, updateFilters, resetFilters } = useUrlFilters(['region', 'type']);
  const [view, setView] = useState('map');
  const [selectedId, setSelectedId] = useState(null);

  const params = useMemo(
    () => ({ region: filters.region, type: filters.type }),
    [filters.region, filters.type],
  );
  const pointsQuery = usePublicQuery(
    ['public', 'mapPoints', params],
    (queryParams, options) => publicApi.getMapPoints(queryParams, options),
    params,
  );

  const points = useMemo(
    () => (Array.isArray(pointsQuery.data?.data) ? pointsQuery.data.data : []),
    [pointsQuery.data],
  );
  const locatedPoints = useMemo(
    () =>
      points
        .map((point) => ({
          ...point,
          lat: Number(point.latitude),
          lng: Number(point.longitude),
        }))
        .filter((point) => Number.isFinite(point.lat) && Number.isFinite(point.lng)),
    [points],
  );
  const center = locatedPoints[0] ? [locatedPoints[0].lat, locatedPoints[0].lng] : DEFAULT_CENTER;
  const selected = points.find((point) => point.id === selectedId) || null;

  return (
    <section className="space-y-6 ">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-950">{t('map.title')}</h1>
        <p className="mt-2 text-slate-600">{t('map.description')}</p>
      </header>

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t('map.title')}>
        <Button
          variant={view === 'map' ? 'primary' : 'secondary'}
          aria-pressed={view === 'map'}
          onClick={() => setView('map')}
        >
          {t('map.mapView')}
        </Button>
        <Button
          variant={view === 'list' ? 'primary' : 'secondary'}
          aria-pressed={view === 'list'}
          onClick={() => setView('list')}
        >
          {t('map.listView')}
        </Button>
      </div>

      <div className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-3">
        <Field label={t('filters.region')} htmlFor="map-region">
          <Input
            id="map-region"
            value={filters.region || ''}
            onChange={(event) => updateFilters({ region: event.target.value })}
          />
        </Field>
        <Field label={t('filters.type')} htmlFor="map-type">
          <select
            id="map-type"
            className={SELECT_CLASS}
            value={filters.type || ''}
            onChange={(event) => updateFilters({ type: event.target.value })}
          >
            <option value="">{t('common.all')}</option>
            {TYPE_OPTIONS.map((type) => (
              <option key={type} value={type}>
                {pointLabel({ type }, t)}
              </option>
            ))}
          </select>
        </Field>
        <div className="flex items-end">
          <Button variant="secondary" onClick={resetFilters}>
            {t('common.resetFilters')}
          </Button>
        </div>
      </div>

      <QueryState query={pointsQuery} emptyText={t('map.noCoordinates')} skeletonCount={4}>
        {(data) => (
          <div className="space-y-4">
            {locatedPoints.length === 0 && <Alert tone="info">{t('map.noCoordinates')}</Alert>}

            {view === 'map' && locatedPoints.length > 0 && (
              <div className="overflow-hidden rounded-lg border border-slate-200 shadow-sm">
                <MapContainer
                  center={center}
                  zoom={7}
                  scrollWheelZoom={false}
                  className="h-[28rem] w-full"
                >
                  <TileLayer
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    attribution={OSM_ATTRIBUTION}
                  />
                  {locatedPoints.map((point) => (
                    <CircleMarker
                      key={point.id}
                      center={[point.lat, point.lng]}
                      radius={9}
                      pathOptions={{
                        color: point.type === 'organization' ? '#1d4ed8' : '#7c3aed',
                        fillColor: point.type === 'organization' ? '#3b82f6' : '#8b5cf6',
                        fillOpacity: 0.85,
                      }}
                      eventHandlers={{ click: () => setSelectedId(point.id) }}
                    >
                      <Tooltip>{point.name}</Tooltip>
                      <Popup>
                        <div className="space-y-1 text-sm">
                          <p className="font-semibold">{point.name}</p>
                          <p>{pointLabel(point, t)}</p>
                          <Link to={pointPath(point)}>{pointLinkLabel(point, t)}</Link>
                        </div>
                      </Popup>
                    </CircleMarker>
                  ))}
                </MapContainer>
              </div>
            )}

            <div
              aria-label={t('map.listView')}
              className="max-h-96 space-y-2 overflow-y-auto rounded-lg border border-slate-200 bg-white p-3"
            >
              <ul className="space-y-2">
                {data.map((point) => (
                  <li key={point.id}>
                    <button
                      type="button"
                      aria-pressed={selectedId === point.id}
                      onClick={() => setSelectedId(point.id)}
                      className={`flex w-full items-center justify-between gap-3 rounded-md border px-3 py-2 text-left text-sm transition ${
                        selectedId === point.id
                          ? 'border-blue-500 bg-blue-50 text-blue-900'
                          : 'border-slate-200 text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{point.name}</span>
                        <span className="block truncate text-xs text-slate-500">
                          {[point.region?.name, pointLabel(point, t)].filter(Boolean).join(' · ')}
                        </span>
                      </span>
                      <Badge tone={point.type === 'organization' ? 'info' : 'warning'}>
                        {pointLabel(point, t)}
                      </Badge>
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <aside aria-live="polite">
              {selected ? (
                <article className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={selected.type === 'organization' ? 'info' : 'warning'}>
                      {pointLabel(selected, t)}
                    </Badge>
                    {selected.orgType && <Badge>{selected.orgType}</Badge>}
                    {selected.region?.name && <Badge>{selected.region.name}</Badge>}
                  </div>
                  <h2 className="mt-3 text-lg font-semibold text-slate-950">{selected.name}</h2>
                  <Link
                    to={pointPath(selected)}
                    className="mt-3 inline-block rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500"
                  >
                    {pointLinkLabel(selected, t)}
                  </Link>
                </article>
              ) : (
                <Alert tone="info">{t('map.selectPoint')}</Alert>
              )}
            </aside>
          </div>
        )}
      </QueryState>
    </section>
  );
}
