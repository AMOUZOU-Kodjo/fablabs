import { screen, within } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../test/renderWithProviders.jsx';
import { ArchiveDetailPage } from './ArchiveDetailPage.jsx';

const ARCHIVE_ID = '77777777-7777-4777-8777-777777777777';

function jsonResponse(payload) {
  return { ok: true, status: 200, text: async () => JSON.stringify(payload) };
}

describe('ArchiveDetailPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders the public detail and only clean downloadable files', async () => {
    const fetchMock = vi.fn(async (input) => {
      const url = new URL(input, 'http://localhost');
      if (url.pathname.includes(`/archives/${ARCHIVE_ID}`)) {
        return jsonResponse({
          data: {
            id: ARCHIVE_ID,
            itemType: 'document',
            title: 'Guide FabLab',
            summary: 'Guide public',
            officialStatus: 'validated',
            publicationDate: '2026-01-10T00:00:00Z',
            translations: [{ lang: 'fr', title: 'Guide FabLab', summary: 'Guide public', body: 'Matériel : **imprimante** 3D' }],
            specialized: { pages: 12 },
            files: [
              {
                id: 'clean-file',
                originalFilename: 'guide.pdf',
                mimeType: 'application/pdf',
                byteSize: 1024,
                scanStatus: 'clean',
                downloadUrl: '/api/v1/files/clean-file/download',
              },
              {
                id: 'photo-file',
                originalFilename: 'photo.jpg',
                mimeType: 'image/jpeg',
                byteSize: 2048,
                scanStatus: 'clean',
                downloadUrl: '/api/v1/files/photo-file/download',
              },
              { id: 'infected-file', originalFilename: 'virus.pdf', scanStatus: 'infected' },
            ],
            publicationAuthorization: {
              licenseCode: 'CC-BY',
              attributionText: 'FabLab Lomé',
              reuseAllowed: true,
            },
          },
          meta: { resolvedLang: 'fr' },
        });
      }
      return jsonResponse({ data: {}, meta: {} });
    });
    vi.stubGlobal('fetch', fetchMock);

    renderWithProviders(
      <Routes>
        <Route path="/archives/:id" element={<ArchiveDetailPage />} />
      </Routes>,
      { route: `/archives/${ARCHIVE_ID}` },
    );

    expect(await screen.findByRole('heading', { name: /guide fablab/i })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /télécharger/i })[0]).toHaveAttribute(
      'href',
      '/api/v1/files/clean-file/download',
    );
    expect(screen.queryByText(/virus.pdf/i)).not.toBeInTheDocument();
    expect(screen.getByText(/cc-by/i)).toBeInTheDocument();
    expect(screen.getByText('imprimante').tagName).toBe('STRONG');
    const photo = screen.getByAltText('photo.jpg');
    expect(photo).toHaveAttribute('src', expect.stringContaining('/files/photo-file/download'));
    expect(within(photo.closest('li')).getByText('photo.jpg')).toBeInTheDocument();
  });
});
