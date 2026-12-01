import { findBestChessMove } from '../chess/ai';
import { ChessPosition } from '../chess/types';
import { Difficulty } from '../core/types';

export interface ChessAIWorkerRequest {
  id: number;
  position: ChessPosition;
  difficulty: Difficulty;
}

export interface ChessAIWorkerResponse {
  id: number;
  result: ReturnType<typeof findBestChessMove>;
}

self.onmessage = (event: MessageEvent<ChessAIWorkerRequest>) => {
  const { id, position, difficulty } = event.data;
  const result = findBestChessMove(position, difficulty);
  const response: ChessAIWorkerResponse = { id, result };
  self.postMessage(response);
};
