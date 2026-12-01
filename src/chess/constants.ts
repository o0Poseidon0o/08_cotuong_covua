import {
  CastlingRights,
  ChessGrid,
  ChessPiece,
  ChessPieceType,
  ChessPosition,
  ChessSide,
} from './types';

export const CHESS_SIZE = 8;
export const FILE_LETTERS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;

export interface ChessPieceMeta {
  type: ChessPieceType;
  nameVi: string;
  sanLetter: string;
  symbolWhite: string;
  symbolBlack: string;
  baseValue: number;
  description: string;
}

export const CHESS_PIECE_META: Record<ChessPieceType, ChessPieceMeta> = {
  king: {
    type: 'king',
    nameVi: 'Vua',
    sanLetter: 'K',
    symbolWhite: '♔',
    symbolBlack: '♚',
    baseValue: 20000,
    description: 'Đi 1 ô theo mọi hướng. Có thể Nhập thành cùng Xe khi chưa di chuyển.',
  },
  queen: {
    type: 'queen',
    nameVi: 'Hậu',
    sanLetter: 'Q',
    symbolWhite: '♕',
    symbolBlack: '♛',
    baseValue: 900,
    description: 'Quân mạnh nhất — đi thẳng hoặc chéo không giới hạn số ô.',
  },
  rook: {
    type: 'rook',
    nameVi: 'Xe',
    sanLetter: 'R',
    symbolWhite: '♖',
    symbolBlack: '♜',
    baseValue: 500,
    description: 'Pháo đài di động — đi ngang hoặc dọc không giới hạn, tham gia Nhập thành.',
  },
  bishop: {
    type: 'bishop',
    nameVi: 'Tượng',
    sanLetter: 'B',
    symbolWhite: '♗',
    symbolBlack: '♝',
    baseValue: 330,
    description: 'Pháp sư chéo — tung đòn ma thuật theo các đường chéo cùng màu ô.',
  },
  knight: {
    type: 'knight',
    nameVi: 'Mã',
    sanLetter: 'N',
    symbolWhite: '♘',
    symbolBlack: '♞',
    baseValue: 320,
    description: 'Kỵ sĩ chùy gai — nhảy hình chữ L vượt qua mọi quân chắn đường.',
  },
  pawn: {
    type: 'pawn',
    nameVi: 'Tốt',
    sanLetter: '',
    symbolWhite: '♙',
    symbolBlack: '♟',
    baseValue: 100,
    description: 'Tiến thẳng 1 ô (2 ô nước đầu), ăn chéo, Bắt qua đường & Phong cấp cuối bàn.',
  },
};

export function oppositeChessSide(side: ChessSide): ChessSide {
  return side === 'white' ? 'black' : 'white';
}

export function getChessSymbol(type: ChessPieceType, side: ChessSide): string {
  return side === 'white'
    ? CHESS_PIECE_META[type].symbolWhite
    : CHESS_PIECE_META[type].symbolBlack;
}

export function posToAlgebraic(row: number, col: number): string {
  return `${FILE_LETTERS[col]}${8 - row}`;
}

export function createInitialChessPosition(): ChessPosition {
  const board: ChessGrid = Array.from({ length: CHESS_SIZE }, () =>
    Array.from({ length: CHESS_SIZE }, () => null)
  );

  const counters: Record<string, number> = {};
  const put = (side: ChessSide, type: ChessPieceType, row: number, col: number) => {
    const key = `${side}_${type}`;
    counters[key] = (counters[key] ?? 0) + 1;
    board[row][col] = {
      id: `c_${key}_${counters[key]}`,
      side,
      type,
      row,
      col,
    };
  };

  const backRank: ChessPieceType[] = [
    'rook',
    'knight',
    'bishop',
    'queen',
    'king',
    'bishop',
    'knight',
    'rook',
  ];

  for (let c = 0; c < 8; c++) {
    put('black', backRank[c], 0, c);
    put('black', 'pawn', 1, c);
    put('white', 'pawn', 6, c);
    put('white', backRank[c], 7, c);
  }

  return {
    board,
    turn: 'white',
    castling: {
      whiteKingSide: true,
      whiteQueenSide: true,
      blackKingSide: true,
      blackQueenSide: true,
    },
    enPassantTarget: null,
    halfMoveClock: 0,
    fullMoveNumber: 1,
  };
}

export function cloneChessGrid(board: ChessGrid): ChessGrid {
  return board.map((row) => row.map((p) => (p ? { ...p } : null)));
}

export function cloneChessPosition(pos: ChessPosition): ChessPosition {
  return {
    board: cloneChessGrid(pos.board),
    turn: pos.turn,
    castling: { ...pos.castling },
    enPassantTarget: pos.enPassantTarget ? { ...pos.enPassantTarget } : null,
    halfMoveClock: pos.halfMoveClock,
    fullMoveNumber: pos.fullMoveNumber,
  };
}

export function getAllChessPieces(board: ChessGrid): ChessPiece[] {
  const out: ChessPiece[] = [];
  for (let r = 0; r < CHESS_SIZE; r++) {
    for (let c = 0; c < CHESS_SIZE; c++) {
      const p = board[r][c];
      if (p) out.push(p);
    }
  }
  return out;
}

export function chessPositionToKey(pos: ChessPosition): string {
  const map: Record<ChessPieceType, string> = {
    king: 'k',
    queen: 'q',
    rook: 'r',
    bishop: 'b',
    knight: 'n',
    pawn: 'p',
  };
  let rows = '';
  for (let r = 0; r < 8; r++) {
    let empty = 0;
    for (let c = 0; c < 8; c++) {
      const p = pos.board[r][c];
      if (!p) {
        empty++;
      } else {
        if (empty > 0) {
          rows += empty;
          empty = 0;
        }
        const ch = map[p.type];
        rows += p.side === 'white' ? ch.toUpperCase() : ch;
      }
    }
    if (empty > 0) rows += empty;
    if (r < 7) rows += '/';
  }

  const c: CastlingRights = pos.castling;
  let castleStr = '';
  if (c.whiteKingSide) castleStr += 'K';
  if (c.whiteQueenSide) castleStr += 'Q';
  if (c.blackKingSide) castleStr += 'k';
  if (c.blackQueenSide) castleStr += 'q';
  if (!castleStr) castleStr = '-';

  const epStr = pos.enPassantTarget
    ? posToAlgebraic(pos.enPassantTarget.row, pos.enPassantTarget.col)
    : '-';

  return `${rows} ${pos.turn === 'white' ? 'w' : 'b'} ${castleStr} ${epStr}`;
}
