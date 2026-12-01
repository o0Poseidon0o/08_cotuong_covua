import { findBestMove } from '../core/ai';
import { BoardGrid, Difficulty, Side } from '../core/types';

export interface AIWorkerRequest {
  id: number;
  board: BoardGrid;
  side: Side;
  difficulty: Difficulty;
}

export interface AIWorkerResponse {
  id: number;
  result: ReturnType<typeof findBestMove>;
}

self.onmessage = (event: MessageEvent<AIWorkerRequest>) => {
  const { id, board, side, difficulty } = event.data;
  const result = findBestMove(board, side, difficulty);
  const response: AIWorkerResponse = { id, result };
  self.postMessage(response);
};
