/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type CandyType = 'red' | 'blue' | 'green' | 'yellow' | 'purple' | 'orange';

export type SpecialType = 'none' | 'striped-h' | 'striped-v' | 'wrapped' | 'color-bomb';

export interface Candy {
  id: string; // Dynamic ID used for rendering lists and key transitions
  type: CandyType;
  special: SpecialType;
}

export interface BoardCell {
  row: number;
  col: number;
  candy: Candy | null;
  hasJelly: boolean; // Needs to be matched on top to clear
  isBlocked: boolean; // Chocolate blockers that prevent swapping, must be cleared by adjacent matches
  isEmptySpace: boolean; // Disabled cells to create challenging shape boards
}

export type LevelGoalType = 'score' | 'jelly' | 'ingredients' | 'blockers';

export interface LevelConfig {
  id: number;
  name: string;
  targetScore: number;
  moves: number;
  gridRows: number;
  gridCols: number;
  goalType: LevelGoalType;
  emptySpaces?: { row: number; col: number }[]; // Coordinates which are holes in the board
  blockers?: { row: number; col: number }[]; // Coordinates which have chocolate/blockers
  jellies?: { row: number; col: number }[]; // Coordinates which have jellies underneath
  targetIngredients?: { type: CandyType; count: number }[]; // Color collector goals
  description: string;
}

export interface PlayerProgress {
  unlockedLevels: number[];
  highScores: Record<number, number>;
  stars: Record<number, number>;
  powerups: {
    hammer: number;
    colorBomb: number;
    extraMoves: number;
    stripedBlast: number;
  };
  lastClaimedDaily: string | null;
}

export type GameStage = 'idle' | 'swapping' | 'matching' | 'falling' | 'powerup-active' | 'gameover' | 'victory';

export interface Particle {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
}

export interface FloatingText {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
}
