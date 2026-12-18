import { GameHistoryService } from './gameHistory.service.js';
import { GamePauseService } from './gamePause.service.js';
import { sendSuccess, sendError } from '../../shared/utils/apiResponse.js';

export const GameController = {
  getHistory: async (req, res) => {
    try {
      const {
        result = 'all',
        category = 'all',
        cursor = '',
        limit = '15',
        includeSummary = 'true',
      } = req.query || {};

      const payload = await GameHistoryService.getUserMatchHistory(req.user.id, {
        result: String(result),
        category: String(category),
        cursor: String(cursor),
        limit: Number(limit),
        includeSummary: String(includeSummary) !== 'false',
      });

      res.setHeader('Cache-Control', 'private, no-store');
      return sendSuccess(res, 'Match history retrieved', payload);
    } catch (error) {
      const status = error?.statusCode || 500;
      return sendError(res, error?.message || 'Could not load match history', null, status);
    }
  },

  getReplay: async (req, res) => {
    try {
      const { matchId } = req.params;
      const replay = await GameHistoryService.getMatchReplay(req.user.id, matchId);
      res.setHeader('Cache-Control', 'private, max-age=120');
      return sendSuccess(res, 'Match replay retrieved', replay);
    } catch (error) {
      const status = error?.statusCode || 500;
      return sendError(res, error?.message || 'Could not load match replay', null, status);
    }
  },

  getPausedGames: async (req, res) => {
    try {
      const pausedGames = await GamePauseService.getPausedGamesForUser(req.user.id);
      res.setHeader('Cache-Control', 'private, no-store');
      return sendSuccess(res, 'Paused games retrieved', { pausedGames });
    } catch (error) {
      const status = error?.statusCode || 500;
      return sendError(res, error?.message || 'Could not load paused games', null, status);
    }
  },

  discardPausedGame: async (req, res) => {
    try {
      const { matchId } = req.params;
      const result = await GamePauseService.discardPausedGame(req.user.id, matchId);
      return sendSuccess(res, 'Paused game discarded', result);
    } catch (error) {
      const status = error?.statusCode || 400;
      return sendError(res, error?.message || 'Could not discard paused game', null, status);
    }
  },

  saveAnalysis: async (req, res) => {
    try {
      const { matchId } = req.params;
      const saved = await GameHistoryService.saveMatchAnalysis(
        req.user.id,
        matchId,
        req.body?.analysis || req.body
      );
      return sendSuccess(res, 'Match analysis saved', saved);
    } catch (error) {
      const status = error?.statusCode || 400;
      return sendError(res, error?.message || 'Could not save match analysis', null, status);
    }
  },
};
