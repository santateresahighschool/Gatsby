// The picture words of check-in without the QR. Kept in step with public._check_words() in the database by check-words.test.ts.
export const CHECK_WORDS = {
  strawberry: "🍓",
  blueberry: "🫐",
  banana: "🍌",
  pineapple: "🍍",
  watermelon: "🍉",
  cherry: "🍒",
  lemon: "🍋",
  grapes: "🍇",
  peach: "🍑",
  avocado: "🥑",
  carrot: "🥕",
  broccoli: "🥦",
  pizza: "🍕",
  taco: "🌮",
  donut: "🍩",
  cookie: "🍪",
  pretzel: "🥨",
  popcorn: "🍿",
  cupcake: "🧁",
  waffle: "🧇",
  apple: "🍎",
  pear: "🍐",
  corn: "🌽",
  burger: "🍔",
} as const;

export type CheckWord = keyof typeof CHECK_WORDS;

export const pictureOf = (word: string): string => (CHECK_WORDS as Record<string, string>)[word] ?? "";
