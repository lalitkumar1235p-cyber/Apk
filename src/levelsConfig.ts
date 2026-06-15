/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { LevelConfig } from './types';

export const LEVEL_CONFIGS: LevelConfig[] = [
  {
    id: 1,
    name: "Sugar Meadows",
    description: "Welcome to Candy Match! Reach the target score by matching 3 or more candy shapes.",
    gridRows: 7,
    gridCols: 7,
    targetScore: 1500,
    moves: 25,
    goalType: 'score',
  },
  {
    id: 2,
    name: "Jelly Lagoon",
    description: "Clear all the jellies underneath the candies! Matches made over jellies will clear them.",
    gridRows: 7,
    gridCols: 7,
    targetScore: 2000,
    moves: 20,
    goalType: 'jelly',
    jellies: [
      { row: 2, col: 2 }, { row: 2, col: 3 }, { row: 2, col: 4 },
      { row: 3, col: 2 }, { row: 3, col: 3 }, { row: 3, col: 4 },
      { row: 4, col: 2 }, { row: 4, col: 3 }, { row: 4, col: 4 },
    ]
  },
  {
    id: 3,
    name: "Choco Citadel",
    description: "Break the chocolates! Match candies next to chocolate blockers to smash them.",
    gridRows: 8,
    gridCols: 8,
    targetScore: 2500,
    moves: 24,
    goalType: 'blockers',
    blockers: [
      { row: 6, col: 2 }, { row: 6, col: 3 }, { row: 6, col: 4 }, { row: 6, col: 5 },
      { row: 5, col: 2 }, { row: 5, col: 5 },
      { row: 4, col: 3 }, { row: 4, col: 4 },
    ]
  },
  {
    id: 4,
    name: "Color Harvest",
    description: "Harvest 25 Red Hearts and 25 Blue Droplets by matching them on the grid!",
    gridRows: 8,
    gridCols: 8,
    targetScore: 3000,
    moves: 22,
    goalType: 'ingredients',
    targetIngredients: [
      { type: 'red', count: 25 },
      { type: 'blue', count: 25 }
    ]
  },
  {
    id: 5,
    name: "Cosmic Cross",
    description: "Clear all jellies on a star-shaped board with a central chocolate fortress!",
    gridRows: 8,
    gridCols: 8,
    targetScore: 4000,
    moves: 26,
    goalType: 'jelly',
    // Custom cross board shape: disable the four 2x2 corner areas
    emptySpaces: [
      { row: 0, col: 0 }, { row: 0, col: 1 }, { row: 1, col: 0 }, { row: 1, col: 1 },
      { row: 0, col: 6 }, { row: 0, col: 7 }, { row: 1, col: 6 }, { row: 1, col: 7 },
      { row: 6, col: 0 }, { row: 7, col: 0 }, { row: 6, col: 1 }, { row: 7, col: 1 },
      { row: 6, col: 6 }, { row: 7, col: 6 }, { row: 6, col: 7 }, { row: 7, col: 7 },
    ],
    blockers: [
      { row: 3, col: 3 }, { row: 3, col: 4 },
      { row: 4, col: 3 }, { row: 4, col: 4 },
    ],
    jellies: [
      { row: 2, col: 3 }, { row: 2, col: 4 },
      { row: 3, col: 2 }, { row: 3, col: 5 },
      { row: 4, col: 2 }, { row: 4, col: 5 },
      { row: 5, col: 3 }, { row: 5, col: 4 },
      { row: 3, col: 3 }, { row: 3, col: 4 },
      { row: 4, col: 3 }, { row: 4, col: 4 },
    ]
  }
];
