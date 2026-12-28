import "./night.css"
import { quizSession, type QuizView } from "./quiz.ts"
import { quizScreen } from "./quiz-screen.ts"
import type { GameDefinition } from "../game.ts"
import { lights } from "./lights.ts"
import { movieSession, type MovieView } from "./movie.ts"
import { movieScreen } from "./movie-screen.ts"
import { launch } from "../transport.ts"

const silly: GameDefinition<QuizView> = {
  id: "silly", title: "Silly Five", create: options => quizSession(options), mount: quizScreen,
}

const movie: GameDefinition<MovieView> = {
  id: "movie", title: "Movie Night", create: movieSession, mount: movieScreen,
}

// Only the native host receives the loaded date. The guest gets one card at a time.
const classic: GameDefinition<QuizView> = {
  id: "classic", title: launch?.date?.title ?? "Classic", mount: quizScreen,
  create(options) {
    if (!launch?.date) throw new Error("Choose a Classic date on the host phone.")
    return quizSession(options, launch.date)
  },
}

export const nightGames = [silly, classic, movie, lights]
