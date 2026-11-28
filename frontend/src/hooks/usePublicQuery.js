import { useQuery } from '@tanstack/react-query';

export function usePublicQuery(queryKey, queryFn, params = {}, options = {}) {
  return useQuery({
    queryKey: [...queryKey, params],
    queryFn: ({ signal }) => queryFn(params, { signal }),
    staleTime: 30_000,
    ...options,
  });
}

export function usePublicDetail(queryKey, queryFn, id, params = {}, options = {}) {
  return usePublicQuery(
    [...queryKey, id],
    (detailParams, requestOptions) => queryFn(id, detailParams, requestOptions),
    params,
    { enabled: Boolean(id), ...options },
  );
}
