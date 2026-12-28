const day = (offset = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toLocaleDateString("sv");
};

let habits = store.load();
if (!habits.length) {
  habits = [
    { name: "Drink water", days: [day(-3), day(-2), day(-1)] },
    { name: "Read 10 pages", days: [day(-1)] },
    { name: "Go for a walk", days: [] },
  ];
}

//@streak
function streak(habit) {
  let n = 0;
  let i = habit.days.includes(day()) ? 0 : -1;
  while (habit.days.includes(day(i))) { n++; i--; }
  return n;
}
//@/streak

function toggle(habit) {
  const today = day();
  const done = habit.days.includes(today);
  habit.days = done ? habit.days.filter((d) => d !== today) : [...habit.days, today];

  //@confetti
  if (!done) {
    const c = document.createElement("div");
    c.className = "confetti";
    c.textContent = "🎉 🎊 🎉 🎊 🎉";
    document.body.append(c);
    setTimeout(() => c.remove(), 1600);
  }
  //@/confetti

  store.save(habits);
  draw();
}

//@plants
function plant(habit) {
  const size = Math.min(habit.days.length, 7);
  const top = 108 - size * 13;
  const leaves = Array.from({ length: size }, (_, i) => {
    const y = 102 - i * 13;
    const x = i % 2 ? 84 : 116;
    return `<ellipse cx="${x}" cy="${y}" rx="15" ry="6.5" fill="var(--leaf)" transform="rotate(${i % 2 ? 24 : -24} ${x} ${y})"/>`;
  }).join("");
  const flower = size > 5 ? `<circle cx="100" cy="${top}" r="9" fill="#e8a33d"/>` : "";
  return `<svg viewBox="0 0 200 120" aria-hidden="true"><path d="M100 114V${top}" stroke="var(--leaf)" stroke-width="5" stroke-linecap="round"/>${leaves}${flower}<path d="M62 115h76" stroke="#8a6a4a" stroke-width="6" stroke-linecap="round"/></svg>`;
}
//@/plants

function draw() {
  document.querySelector("#date").textContent = new Date().toLocaleDateString("en", { weekday: "long", month: "long", day: "numeric" });

  const garden = document.querySelector("#garden");
  garden.replaceChildren(...habits.map((habit) => {
    const b = document.createElement("button");
    b.className = "habit" + (habit.days.includes(day()) ? " done" : "");
    b.onclick = () => toggle(habit);

    //@plants
    b.innerHTML = plant(habit);
    //@/plants

    const name = document.createElement("strong");
    name.textContent = habit.name;
    b.append(name);

    //@streak
    const s = document.createElement("span");
    s.className = "streak";
    s.textContent = streak(habit) ? `${streak(habit)} ${streak(habit) === 1 ? "day" : "days"} in a row` : "Water it today";
    b.append(s);
    //@/streak

    return b;
  }));

  //@weekly
  const week = document.querySelector("#week");
  week.replaceChildren(...Array.from({ length: 7 }, (_, i) => {
    const d = day(i - 6);
    const cell = document.createElement("div");
    cell.className = i === 6 ? "today" : "";
    const count = habits.filter((h) => h.days.includes(d)).length;
    cell.innerHTML = `<b>${count}</b>${new Date(d).toLocaleDateString("en", { weekday: "short" })}`;
    return cell;
  }));
  //@/weekly
}

document.querySelector("#add").onsubmit = (event) => {
  event.preventDefault();
  const input = document.querySelector("#name");
  if (!input.value.trim()) return;
  habits.push({ name: input.value.trim(), days: [] });
  input.value = "";
  store.save(habits);
  draw();
};

draw();
