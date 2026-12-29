import type { Text } from "./type";

const month = "grudnia";
const text = {
  title: "Niobium, pamięć projektu dla agentów AI",
  description: "Agenci AI zapisują w Twoim projekcie, co się zmieniło, co zostało ustalone i co się nie udało. Następny pracuje dalej, a Ty sprawdzasz wszystko w jednym spokojnym miejscu.",
  skip: "Przejdź do treści",
  nav: { how: "Jak to działa", faq: "Pytania", source: "Kod źródłowy", language: "Język" },
  hero: {
    title: ["Agenci AI zapominają.", "Twój projekt pamięta."],
    lead: "Agenci zapisują w folderze projektu, co się zmieniło, co zostało ustalone i co się nie udało. Następny to czyta i pracuje dalej. Ty sprawdzasz ich pracę tutaj, bez znajomości Gita i kodu.",
    get: "Pobierz dla Windows",
    note: "Darmowe i otwarte, dla Windows 10 i 11",
    try: "Śmiało, klikaj. Tak pyta Cię aplikacja.",
  },
  desk: {
    label: "Działający fragment aplikacji",
    check: "Sprawdź",
    decide: "Zdecyduj",
    next: "Następny krok",
    nothing: "Nic do sprawdzenia",
    answered: "Brak otwartych pytań",
    works: "Działa",
    fails: "Nie działa",
    wrong: "Co poszło nie tak?",
    wrongHint: "Następny agent przeczyta to na początku.",
    reasons: ["Nic się nie dzieje", "Źle to wygląda", "Widzę błąd", "Zepsuło się coś innego"],
    send: "Odeślij",
    back: "Wstecz",
    sent: "Odesłane. Następny agent zacznie od tego.",
    saved: "Twoja odpowiedź jest już częścią projektu.",
    caught: "Jesteś na bieżąco",
    caughtHint: "W prawdziwej aplikacji to dobry moment, żeby zamknąć okno i zająć się czymś innym.",
    again: "Zacznij od nowa",
    checks: [
      { who: "Antigravity, wczoraj", title: "Ogród ciemnieje na noc", what: "Gdy Windows używa ciemnego motywu, ogród też.", steps: ["Przełącz Windows na ciemny motyw.", "Otwórz ogród. Tło jest ciemnozielone, a tekst jasny."] },
      { who: "Claude Code, godzinę temu", title: "Cały tydzień na jednym widoku", what: "Rząd nad roślinami pokazuje ostatnie siedem dni.", steps: ["Otwórz ogród. Dzisiejszy dzień ma zieloną ramkę.", "Kliknij roślinę, która nie jest jeszcze zrobiona. Dzisiejsza liczba rośnie o jeden."] },
    ],
    decision: {
      who: "Codex, dwa dni temu",
      title: "Czy ogród ma przypominać wieczorem?",
      why: "Dzięki przypomnieniom ludzie wracają, ale to też pierwsza rzecz, którą wyłączają.",
      options: [
        { name: "Cicha wskazówka w aplikacji", good: "Nigdy nie przeszkadza.", bad: "Widać ją tylko w otwartej aplikacji." },
        { name: "Powiadomienie o 20:00", good: "Dotrze, nawet gdy zapomnisz.", bad: "Musi poprosić o zgodę." },
      ],
      choose: "Wybieram to",
      chosen: "Wybrane",
    },
    task: {
      title: "Zmiana nazwy nawyku",
      done: "Można kliknąć nazwę nawyku i ją zmienić. Roślina zachowuje liście.",
      prompt: "Kontynuuj projekt Bean Garden.\n\nNajpierw przeczytaj niobium/STATE.md i niobium/RULES.md.\n\nTwoje zadanie: zmiana nazwy nawyku.\nGotowe, gdy: można kliknąć nazwę nawyku i ją zmienić. Roślina zachowuje liście.\n\nCzerwone linie:\nWszystko musi działać bez internetu.\nNie dodawaj bibliotek bez pytania mnie.",
      copy: "Kopiuj polecenie startowe",
      copied: "Skopiowano",
    },
    since: "9 kroków od 16 grudnia",
    now: "Teraz",
    planned: "w planie: 3",
    picture: "Zrzut ekranu ogrodu nawyków",
  },
  handoff: {
    before: "Otwórz",
    after: "i napisz „kontynuuj”",
    any: "innego agenta",
    steps: [
      { title: "Agent zapisuje, co zrobił", text: "Co się zmieniło, jak to sprawdzić i dlaczego. To zwykły plik tekstowy w Twoim projekcie." },
      { title: "Ty próbujesz i odpowiadasz", text: "Działa albo nie działa i dlaczego. Tylko Ty możesz powiedzieć, że coś działa. Agentom tego nie wolno." },
      { title: "Następny zaczyna od tego miejsca", text: "Czyta Twoją odpowiedź, zanim czegokolwiek dotknie. Może to być nowy czat albo agent innej firmy." },
    ],
    file: {
      title: "Ogród ciemnieje na noc",
      status: ["needs-check", "works"],
      checked: "2026-12-26",
      what: "Co się zmieniło",
      whatText: "Gdy Windows używa ciemnego motywu, ogród też.",
      how: "Jak sprawdzić",
      howText: "Przełącz Windows na ciemny motyw i otwórz ogród.",
    },
    chat: { you: "kontynuuj", agent: "Ciemny ogród działa, zostało to wczoraj sprawdzone. Następna w planie jest zmiana nazwy nawyku. Zaczynam od niej." },
  },
  past: {
    title: "Każdy dzień wciąż tu jest",
    lead: "Przewijaj dalej. Projekt cofa się dzień po dniu i widać, jak wtedy wyglądał.",
    day: "Dzień {n} z 5",
    undone: "Cofnięte",
    days: [
      { n: 26, month, weekday: "Sobota", title: "Widać cały tydzień", text: "Jeden opuszczony dzień wygląda niegroźnie, gdy widać wszystkie siedem.", who: "Claude Code", picture: "weekly.png" },
      { n: 21, month, weekday: "Poniedziałek", title: "Ciepłe kolory papieru", text: "Ktoś napisał, że białe tło męczy wieczorem oczy.", who: "Claude Code", picture: "warm.webp" },
      { n: 19, month, weekday: "Sobota", title: "Konfetti po każdym nawyku", text: "Raz zabawne, drugiego dnia męczące. Cofnięte, a wszystko nowsze zostało.", who: "Antigravity", picture: "confetti.webp" },
      { n: 18, month, weekday: "Piątek", title: "Licznik dni z rzędu", text: "Łatwiej wytrwać, gdy szkoda przerwać serię.", who: "Codex", picture: "streak.webp" },
      { n: 16, month, weekday: "Środa", title: "Każdy nawyk to roślina", text: "Rosnąca roślina cieszy bardziej niż ptaszek w kratce.", who: "Claude Code", picture: "plants.webp" },
    ],
  },
  ask: {
    title: "Zapytaj projekt, nie historię czatu",
    lead: "Odpowiedzi są już zapisane.",
    sample: "Obrazy z aplikacji, z dołączonym do niej przykładowym projektem. Notatki w nim są po angielsku.",
    items: {
      away: { title: "Co się działo, gdy mnie nie było?", text: "Każda zmiana i każde pytanie, od najnowszych, z obrazem, jeśli jest." },
      why: { title: "Dlaczego ten plik tak wygląda?", text: "Wybierz plik i zobacz, które zmiany go ukształtowały i z jakiego powodu." },
      tried: { title: "Czy już tego nie próbowaliśmy?", text: "Nieudane pomysły zostają zapisane razem z powodem. Agenci czytają je, zanim zaczną." },
      lines: { title: "Czego agentowi nie wolno ruszać?", text: "Zapisz to raz jako czerwoną linię. Wskaż w niej plik lub folder, a dowiesz się, gdy coś się tam zmieni." },
      undo: { title: "Czy mogę cofnąć tylko to jedno?", text: "Najpierw widzisz, które pliki wrócą do poprzedniej postaci. Nowsza praca zostaje." },
    },
  },
  folder: {
    title: "To folder i należy do Ciebie",
    lead: "Wszystko to zwykły tekst obok Twojego kodu. Nie ma konta, serwera ani śledzenia. Jeśli usuniesz aplikację, notatki zostaną.",
    online: "Aplikacja łączy się z internetem w jednym celu. Jeśli projekt ma swój serwer Git, pyta tam, czy czeka coś nowszego, i pobiera to dopiero po Twoim kliknięciu.",
    files: [
      ["STATE.md", "Gdzie jest projekt i co dalej"],
      ["RULES.md", "Twoje czerwone linie"],
      ["changes/", "Co zostało zrobione, z dowodem"],
      ["decisions/", "Co zostało wybrane i dlaczego"],
      ["attempts/", "Co się nie udało, żeby nikt tego nie powtarzał"],
      ["roadmap/", "Plan"],
      ["inbox/", "Myśli zapisane dla następnego agenta"],
    ],
  },
  faq: {
    title: "Zanim zainstalujesz",
    items: [
      { title: "Czy muszę znać Gita albo kod?", text: "Nie. Każda zmiana jest wyjaśniona prostymi słowami. Cofanie zmian i podróż w czasie potrzebują pod spodem Gita, a konfiguracja uruchomi go za Twoją zgodą." },
      { title: "Z którymi agentami to działa?", text: "Konfiguracja zna Claude Code, Codex, Antigravity, Cursor, GitHub Copilot i Gemini CLI i sama znajduje te, które masz na komputerze. Inni agenci, którzy czytają AGENTS.md, dostają te same instrukcje." },
      { title: "Dlaczego Windows ostrzega przed instalatorem?", text: "Windows robi tak z programami bez płatnego podpisu, a ten go nie ma. Wybierz „Więcej informacji”, a potem „Uruchom mimo to”. Na stronie wydania jest suma kontrolna, więc możesz sprawdzić, czy masz prawdziwy plik." },
      { title: "Mój projekt jest publiczny. Czy notatki też?", text: "Tak, to pliki w repozytorium, takie jak inne. Konfiguracja o tym mówi i proponuje, żeby trzymać je tylko na Twoim komputerze. Aplikacja szuka haseł i kluczy, zanim coś zapisze lub udostępni, ale żadna kontrola nie znajdzie wszystkiego." },
      { title: "Jak się tego pozbyć?", text: "W Ustawieniach, w części „Ten projekt”, wybierz „Usuń”. Instrukcje dla agentów znikną, a kod zostanie bez zmian. Notatki są usuwane tylko na Twoje życzenie." },
      { title: "Czy jest wersja na Maca albo Linuksa?", text: "Na razie nie. Niobium powstaje dla Windows." },
    ],
  },
  end: { title: "Podejmij pracę tam, gdzie stanęła", lead: "Wystarczy jeden folder i kilka minut. Zobaczysz każdą linijkę, zanim zostanie dodana." },
  foot: { licence: "Licencja MIT", others: "Praca innych osób", install: "Instalacja w Windows", free: "Niobium nie jest powiązane z Anthropic, OpenAI, Google ani innymi twórcami wymienionych tu agentów." },
} satisfies Text;

/** A one-letter word never ends a line in Polish. The prompt is copied, so it keeps plain spaces. */
const tie = <T,>(x: T, key?: string): T =>
  (typeof x === "string" ? (key === "prompt" ? x : x.replace(/(?<=^|[\s(„])([aiouwz]) /gi, "$1\u00a0")) : Array.isArray(x) ? x.map((y) => tie(y)) : x && typeof x === "object" ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, tie(v, k)])) : x) as T;
export default tie<Text>(text);
