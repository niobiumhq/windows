/** Words that agents use and beginners shouldn't have to look up. */
export const GLOSSARY: Record<string, string> = {
  api: "A way for two programs to talk to each other, like a waiter carrying orders between you and the kitchen.",
  backend: "The part of an app you don't see. It runs on a computer somewhere else.",
  frontend: "The part of an app you see and click.",
  branch: "A separate copy of the project where changes can be tried without touching the main one.",
  bug: "A mistake that makes the app do something it shouldn't.",
  cache: "A copy kept nearby so that something opens faster next time.",
  commit: "A saved snapshot of the project, with a note about what changed.",
  component: "A building block of a screen, such as a button or a card.",
  cookie: "A small note a website leaves in your browser, for example to remember that you signed in.",
  database: "An organised place where an app keeps its information.",
  dependency: "A ready-made piece of code by someone else that this project relies on.",
  deploy: "Putting a new version of the app where people can use it.",
  endpoint: "One specific address where a program answers a certain kind of question.",
  framework: "A ready-made skeleton that an app is built on.",
  git: "The tool that keeps every saved version of the project, so you can always go back.",
  json: "A simple text format that programs use to exchange information.",
  library: "Ready-made code by someone else that you can use in your project.",
  localstorage: "A small notebook inside your browser where an app can keep things.",
  merge: "Joining two versions of the project into one.",
  migration: "A careful change to how stored information is organised.",
  refactor: "Tidying up the code without changing what the app does.",
  repository: "The project folder together with its whole history.",
  server: "A computer that is always on and answers requests from other computers.",
  token: "A long secret code that proves who you are, like a hotel key card.",
};
const FORMS: Record<string, string> = { apis: "api", branches: "branch", bugs: "bug", commits: "commit", components: "component", cookies: "cookie", databases: "database", dependencies: "dependency", deployed: "deploy", libraries: "library", servers: "server", tokens: "token", repo: "repository", cached: "cache", endpoints: "endpoint", merged: "merge", refactored: "refactor" };
export function lookUp(word: string): string | undefined {
  const w = word.toLowerCase();
  return GLOSSARY[w] ?? GLOSSARY[FORMS[w]];
}
