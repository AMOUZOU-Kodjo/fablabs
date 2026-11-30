import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  getSubmission,
  getSubmissionDecisions,
  getSubmissionHistory,
  getSubmissionStats,
  listSubmissions,
  submitCorrection,
  withdrawSubmission,
} from './submissions.js';

function jsonResponse(payload) {
  return { ok: true, status: 200, text: async () => JSON.stringify(payload) };
}

describe('submissions api', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('lists own submissions with contract filters', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ data: [], meta: { total: 0 } }));
    vi.stubGlobal('fetch', fetchMock);

    await listSubmissions({ scope: 'mine', status: 'in_review', page: 2, pageSize: 10 });

    const url = new URL(fetchMock.mock.calls[0][0], 'http://localhost');
    expect(url.pathname).toBe('/api/v1/submissions');
    expect(url.searchParams.get('scope')).toBe('mine');
    expect(url.searchParams.get('status')).toBe('in_review');
    expect(url.searchParams.get('page')).toBe('2');
    expect(url.searchParams.get('pageSize')).toBe('10');
  });

  it('loads the submission overview from the stats route', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ data: { total: 3 }, meta: {} }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await getSubmissionStats({ scope: 'mine' });

    expect(result.data.total).toBe(3);
    const url = new URL(fetchMock.mock.calls[0][0], 'http://localhost');
    expect(url.pathname).toBe('/api/v1/submissions/stats');
    expect(url.searchParams.get('scope')).toBe('mine');
  });

  it('loads detail, history and decisions with encoded ids', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ data: {} }));
    vi.stubGlobal('fetch', fetchMock);

    await getSubmission('sub-1');
    await getSubmissionHistory('sub-1');
    await getSubmissionDecisions('sub-1');

    expect(fetchMock.mock.calls.map(([input]) => new URL(input, 'http://localhost').pathname)).toEqual([
      '/api/v1/submissions/sub-1',
      '/api/v1/submissions/sub-1/history',
      '/api/v1/submissions/sub-1/decisions',
    ]);
  });

  it('withdraws a published submission', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ data: { id: 'sub-1' } }));
    vi.stubGlobal('fetch', fetchMock);

    await withdrawSubmission('sub-1', { reason: 'Retrait demandé' });

    const [input, init] = fetchMock.mock.calls[0];
    expect(new URL(input, 'http://localhost').pathname).toBe('/api/v1/submissions/sub-1/withdraw');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual({ reason: 'Retrait demandé' });
  });

  it('posts corrections without an idempotency key', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ data: { id: 'version-1' } }));
    vi.stubGlobal('fetch', fetchMock);

    await submitCorrection('sub-1', { changeSummary: 'Ajout de métadonnées' });

    const [input, init] = fetchMock.mock.calls[0];
    expect(new URL(input, 'http://localhost').pathname).toBe('/api/v1/submissions/sub-1/corrections');
    expect(init.method).toBe('POST');
    expect(init.headers['Idempotency-Key']).toBeUndefined();
  });
});
