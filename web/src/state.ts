/** The state of one game. Plain data and pure functions, so the rules of play are tested without a browser. */
import { Bird, Feedback, MAX_GUESSES, compare } from "../../core/src/index";

export interface Game {
  answer: Bird;
  guesses: Bird[];
}

export type Status = "playing" | "won" | "lost";

export const newGame = (answer: Bird): Game => ({ answer, guesses: [] });

export function status(game: Game): Status {
  if (game.guesses.some((g) => g.id === game.answer.id)) return "won";
  return game.guesses.length >= MAX_GUESSES ? "lost" : "playing";
}

/** Add a guess. A finished game and a repeated guess are left unchanged. */
export function addGuess(game: Game, bird: Bird): Game {
  if (status(game) !== "playing" || game.guesses.some((g) => g.id === bird.id)) return game;
  return { ...game, guesses: [...game.guesses, bird] };
}

export const feedbacks = (game: Game): Feedback[] => game.guesses.map((g) => compare(g, game.answer));
