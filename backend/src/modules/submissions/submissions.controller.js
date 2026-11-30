import { ok, created, noContent, withRequestMeta } from '../../shared/utils/http.js';
import { pageMeta } from '../../shared/utils/pagination.js';
import { submissionsService } from './submissions.service.js';

export const submissionsController = {
  async create(req, res) { return created(res, await submissionsService.create(req.user, req.body, { requestId: req.requestId }), withRequestMeta(req)); },
  async list(req, res) {
    const out = await submissionsService.list(req.user, req.query);
    return ok(res, out.rows, pageMeta(req, out));
  },
  async stats(req, res) {
    return ok(res, await submissionsService.stats(req.user, req.query), withRequestMeta(req));
  },
  async getById(req, res) { return ok(res, await submissionsService.getById(req.user, req.params.id), withRequestMeta(req)); },
  async history(req, res) {
    const out = await submissionsService.history(req.user, req.params.id, req.query);
    return ok(res, out.rows, pageMeta(req, out));
  },
  async decisions(req, res) { return ok(res, await submissionsService.decisions(req.user, req.params.id), withRequestMeta(req)); },
  async corrections(req, res) { return created(res, await submissionsService.corrections(req.user, req.params.id, req.body, { requestId: req.requestId }), withRequestMeta(req)); },
  async decide(req, res) { return created(res, await submissionsService.decide(req.user, req.params.id, req.body, { requestId: req.requestId }), withRequestMeta(req)); },
  async publish(req, res) { return ok(res, await submissionsService.transition(req.user, req.params.id, 'publish', req.body, { requestId: req.requestId }), withRequestMeta(req)); },
  async withdraw(req, res) { return ok(res, await submissionsService.withdraw(req.user, req.params.id, req.body, { requestId: req.requestId }), withRequestMeta(req)); },
  async delete(req, res) {
    await submissionsService.delete(req.user, req.params.id, { requestId: req.requestId });
    return noContent(res);
  },
  async suspend(req, res) { return ok(res, await submissionsService.transition(req.user, req.params.id, 'suspend', req.body, { requestId: req.requestId }), withRequestMeta(req)); },
  async restore(req, res) { return ok(res, await submissionsService.transition(req.user, req.params.id, 'restore', req.body, { requestId: req.requestId }), withRequestMeta(req)); },
  async archive(req, res) { return ok(res, await submissionsService.transition(req.user, req.params.id, 'archive', req.body, { requestId: req.requestId }), withRequestMeta(req)); },
  async listAssignments(req, res) { return ok(res, await submissionsService.listAssignments(req.user, req.params.id), withRequestMeta(req)); },
  async createAssignment(req, res) { return created(res, await submissionsService.createAssignment(req.user, req.params.id, req.body, { requestId: req.requestId }), withRequestMeta(req)); },
  async deleteAssignment(req, res) {
    await submissionsService.deleteAssignment(req.user, req.params.id, req.params.assignmentId, req.body, { requestId: req.requestId });
    return noContent(res);
  },
  async recommendations(req, res) { return ok(res, await submissionsService.recommendations(req.user, req.params.id), withRequestMeta(req)); },
  async generateRecommendations(req, res) { return ok(res, await submissionsService.generateRecommendations(req.user, req.params.id, { requestId: req.requestId }), withRequestMeta(req)); },
};
