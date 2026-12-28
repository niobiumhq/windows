import { msg } from "./i18n";

/** Words that agents use and beginners shouldn't have to look up. */
export const GLOSSARY: Record<string, string> = {
  api: msg("A way for two programs to talk to each other, like a waiter carrying orders between you and the kitchen."),
  backend: msg("The part of an app you don't see. It runs on a computer somewhere else."),
  frontend: msg("The part of an app you see and click."),
  branch: msg("A separate copy of the project where changes can be tried without touching the main one."),
  bug: msg("A mistake that makes the app do something it shouldn't."),
  cache: msg("A copy kept nearby so that something opens faster next time."),
  commit: msg("A saved snapshot of the project, with a note about what changed."),
  component: msg("A building block of a screen, such as a button or a card."),
  cookie: msg("A small note a website leaves in your browser, for example to remember that you signed in."),
  database: msg("An organised place where an app keeps its information."),
  dependency: msg("A ready-made piece of code by someone else that this project relies on."),
  deploy: msg("Putting a new version of the app where people can use it."),
  endpoint: msg("One specific address where a program answers a certain kind of question."),
  framework: msg("A ready-made skeleton that an app is built on."),
  git: msg("The tool that keeps every saved version of the project, so you can always go back."),
  json: msg("A simple text format that programs use to exchange information."),
  library: msg("Ready-made code by someone else that you can use in your project."),
  localstorage: msg("A small notebook inside your browser where an app can keep things."),
  merge: msg("Joining two versions of the project into one."),
  migration: msg("A careful change to how stored information is organised."),
  refactor: msg("Tidying up the code without changing what the app does."),
  repository: msg("The project folder together with its whole history."),
  server: msg("A computer that is always on and answers requests from other computers."),
  token: msg("A long secret code that proves who you are, like a hotel key card."),
};
const FORMS: Record<string, string> = { apis: "api", branches: "branch", bugs: "bug", commits: "commit", components: "component", cookies: "cookie", databases: "database", dependencies: "dependency", deployed: "deploy", libraries: "library", servers: "server", tokens: "token", repo: "repository", cached: "cache", endpoints: "endpoint", merged: "merge", refactored: "refactor" };
export function lookUp(word: string): string | undefined {
  const w = word.toLowerCase();
  return GLOSSARY[w] ?? GLOSSARY[FORMS[w]];
}
