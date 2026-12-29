const REPO = "https://github.com/niobiumhq/windows";
export const LINKS = {
  source: REPO,
  download: `${REPO}/releases/latest`,
  licence: `${REPO}/blob/main/LICENSE`,
  others: `${REPO}/blob/main/THIRD_PARTY.md`,
  install: `${REPO}/blob/main/docs/windows.md`,
};
/** A file in `public`, wherever the site is served from. */
export const file = (path: string) => import.meta.env.BASE_URL + path;
