export function ok(res, data, meta) {
  const payload = { data };
  if (meta !== undefined) payload.meta = meta;
  return res.json(payload);
}

export function created(res, data, meta, location) {
  if (location) res.setHeader('Location', location);
  const payload = { data };
  if (meta !== undefined) payload.meta = meta;
  return res.status(201).json(payload);
}

export function noContent(res) {
  return res.status(204).send();
}

export function withRequestMeta(req, meta = {}) {
  return { requestId: req.requestId, ...meta };
}
