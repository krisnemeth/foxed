/**
 * The Foxed fox, drawn for this app. The pale half of its face is an open book: two pages meeting at the fold.
 * One set of shapes for both the app icon and the sign beside the name. `viewBox` is 0 0 100 100.
 */
export const FOX = {
  head: "M15 9C23 13 32 20 38 27Q50 23 62 27C68 20 77 13 85 9C91 23 93 38 91 53C80 70 66 83 50 92C34 83 20 70 9 53C7 38 9 23 15 9Z",
  ears: "M20 19C25 22 29 26 32 30C27 33 23 37 20 42C18 34 18 26 20 19ZM80 19C75 22 71 26 68 30C73 33 77 37 80 42C82 34 82 26 80 19Z",
  pages: "M9 53C25 49 42 54 50 66C58 54 75 49 91 53C80 70 66 83 50 92C34 83 20 70 9 53Z",
  fold: "M50 66V84",
  nose: "M42 82Q50 78 58 82Q56 90 50 93Q44 90 42 82Z",
  eyes: [[34, 44], [66, 44]],
} as const;
