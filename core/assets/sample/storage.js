// Habits live in this browser only. See niobium/decisions for the reason.
const KEY = "habit-garden";

const store = {
  load() {
    try {
      return JSON.parse(localStorage.getItem(KEY)) || [];
    } catch {
      return [];
    }
  },
  save(habits) {
    localStorage.setItem(KEY, JSON.stringify(habits));
  },
};
