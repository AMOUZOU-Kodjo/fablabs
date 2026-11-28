import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { filtersFromSearchParams, parseInteger } from '../utils/query.js';

export function useUrlFilters(keys = [], defaults = {}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = filtersFromSearchParams(searchParams, keys);
  const values = { ...defaults, ...filters };

  const updateFilters = useCallback(
    (patch, { resetPage = true } = {}) => {
      const next = new URLSearchParams(searchParams);
      for (const [key, value] of Object.entries(patch)) {
        if (value === undefined || value === null || value === '') next.delete(key);
        else next.set(key, String(value));
      }
      if (resetPage && patch.page === undefined) next.delete('page');
      setSearchParams(next);
    },
    [searchParams, setSearchParams],
  );

  const setPage = useCallback(
    (page) => updateFilters({ page }, { resetPage: false }),
    [updateFilters],
  );

  const resetFilters = useCallback(() => setSearchParams(new URLSearchParams()), [setSearchParams]);

  return {
    filters: values,
    searchParams,
    updateFilters,
    setPage,
    resetFilters,
    page: parseInteger(searchParams.get('page'), 1),
    pageSize: parseInteger(searchParams.get('pageSize'), 25),
  };
}
