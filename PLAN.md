# Plan and ideas

Nothing gets scrapped: an idea that isn't built moves to "Ideas to weigh", with a note on why it waits.
Two rules from the start: the project stays free (no paid services, no AI), and personality must never turn into gimmick.

## Words we use
- **Word card**: what opens when a word is held (it used to be the speech bubble).
- **Book mode**: two facing pages lying on a desk. **Desk**: the background around the book.
- **Scribble**: a translation written by hand in the margin.
- **Learning center**: the Words page, reached from home. Keeps every saved word.

## Decided
### Layouts
| Screen | Book | Menu | Saved words |
|---|---|---|---|
| iPhone, any iPad upright | one page; scroll is an option | pill at the bottom | sheet |
| iPad mini and 11", sideways | two pages, page-turn only, follows the finger | pill at the bottom | panel sliding in from the right |
| iPad 13" sideways, computers | the same open book, centred | left sidebar with the brand name | right sidebar |

- On large screens the book stays the same size and the desk around it grows: a wider view of the theme.
- Both sidebars collapse. One open: the book moves aside. Both open: they lie over the book and everything behind is blurred.
- Word card: fixed at the bottom in place of the pill on phones and upright iPads; beside the word in book mode.

### Scribbles (a setting, book mode only)
- Saving a word also writes its translation in the outer margin, level with the word, tilted a little either way.
- A slightly messy underline runs from the word to the note.
- Pencil (Gaegu) and pen (Patrick Hand). Readable before pretty, nothing too cursive.
- The right sidebar is off while scribbles are on; the words are still in the learning center. The book does not move aside.

### Themes
- Highlighters keep their order in every theme (blue noun, orange verb, pink adjective, yellow rest) and only shift in hue.
- Added: Tarot, Light Academia, Dark Academia. Tarot is drawn fresh in the style of the 1909 deck and called only "Tarot".
- Colorsoft is now called Soft Color (decided 17 December; it was a Kindle product name).

## Built (17 December)
Word card, book mode, both sidebars, slide-in words panel, margin notes, the three themes.
A turning page hangs over the edge of the book. A tap beside the book opens the menu.
Not tried on a real iPhone or iPad yet.

## Reading controls and reading time
- 17 December, second round: the timer is red and opens today's reading against the daily goal (no goal to begin with, then steps of 15, also set on the profile) with the last seven days. The switch is black, Read in teal or Learn in yellow. Contents moved to the line at the top of the page. Every sheet slides up behind the bar, which stays on top, and can be swiped away downwards.
- 17 December, third round: the theme's sign sits left of the black switch, which keeps its old size, and the dots right of it. The sign goes back to the library, the dots open Themes & Settings (decided 19 December). The coloured half of the switch reaches up to its border, so its outline matches the keys beside it. The timer moved up to the progress line: time on the left, place in the book on the right. It still opens today's reading. The iPad and computer layout keeps its own timer, bottom left.
- First round, partly replaced by the line above. Bottom bar in a book: reading time on the left, Contents and Words as a sliding switch in the middle (it stays where it was left), settings (three dots) on the right. Coloured in every theme with that theme's highlighters.
- 13" iPad sideways and computers: same colours on the round buttons, the time in whole minutes at the bottom left.
- Search in a book is gone (17 December); it wasn't useful here.
- A sitting counts while a book is open and on screen. On a computer the window must be in use, and five minutes without touching anything stops it (a web page can't see the screen dim). A break under ten minutes carries on the same sitting.
- Saved per book and reading day (from 03:00) in `reading_sessions`. Next: reading stats outside the book.

## Brand
- **Foxed** (decided 17 December). Foxing is the brown spotting on old pages, and the fox is the app's sign. The name isn't tied to Hungarian, so other languages can follow.
- The sign is the origami fox from SVG Repo, in its own paper colours; the Night owl comes from the same place (`src/lib/origami.ts`, originals in `art/`). My first drawn fox is kept in `art/fox-drawn.ts`. Their exact licence on SVG Repo is still to be checked before the app is ever sold.
- Storage keys keep the old `marginalia-` prefix, so nobody loses their theme or downloaded books.
- Four themes have their own sign: a swallow for Tattoo, a sun for Tarot, a chip for Micrographics whose four dots are the highlighters (all Vecteezy, credited in the footer, `public/emblems.svg`) and the owl for Night.
- Address: foxed.vercel.app. The old marginalia-reader.vercel.app keeps working, so nobody is cut off. Every push to `main` goes live: Vercel is connected to GitHub.
- Downloaded and not used yet: a candle (Dark Academia), a plain open book.

## Landing page (17 December)
- The real reader runs inside a picture of an iPhone (`public/iphone.webp`, cut out of the mockup): word card, Learn, themes, reading time, contents, page turns. Nothing in it is kept or sent.
- It always wears the default theme. The themes are tried on one sample page instead.
- The word section marks one sentence word by word, with each meaning under its word and a key to the four colours. The page no longer mentions Kindle or Colorsoft; that theme is now called Soft Color (its id stays `colorsoft`).
- The headline is "Learn Hungarian by the book" (decided 17 December).
- Every call to action says "Start learning".
- A pill navbar with a link to each section. It ends on "All that, free."
- Every button, in the app and outside it, is a full pill.

## Voices (17 December)
- Words were read by the device's own voice, which is unreliable in Safari and missing on some phones. Now our server reads them with Supertonic 3: open, free, female (F1) or male (M2), chosen in a book's Themes & Settings, on Words, the profile and the landing page.
- In a test with a speech recogniser it was understood better than Apple's Hungarian voice and the three Piper ones. The device's voice is still there for when there is no connection.
- Speed (18 December): every word on screen is fetched before its tap and kept in memory, so it plays in about a tenth of a second instead of 0.7–3 s. Opening a book or the Words page wakes the model, which takes a few seconds to load after a quiet spell. Words said before come from Vercel's cache in about 0.1 s.
- The model (400 MB) isn't in git: `pnpm voice:model` fetches it, and the build does so by itself. It makes the one function bigger than 250 MB, which needs Vercel's large functions (on by default for new projects).

## Waiting for a decision
- Default theme and font pair (/lab).

## The desk lab, set aside
The first try (an object, a surface and an emblem per theme, and the library as a table with a shelf) did not convince.
It is kept on the branch `desk-lab`, at /lab/desk. Next: take the themes one at a time and craft each properly.

## Ideas to weigh
### Objects on the desk (first versions on the branch `desk-lab`)
- Green-glass library reading lamp.
- Tattoo: a swallow beside the brand name, carrying a banner with today's word count.
- Dark Academia: a candle that burns down as the book nears its end.
- Light Academia: learned words become pressed flowers or ferns.
- Tarot: a sun with a face.
- Micrographics: cutting mat, and a steel rule that measures progress.
- Colorsoft: a paint box with the four highlighters.
- An emblem beside the brand name for every theme.
- Desk surfaces: flash sheet, night sky, linen, walnut, evening sky.
- Library as a table with a shelf below; Tarot books as numbered cards.
- Dusk: a moon that follows the real moon's phase.

### Not built yet
- More language pairs than Hungarian to English. The dictionary, the word endings, the voice and the wording on the site all assume Hungarian today.
- Paintbox (Colorsoft): the desk takes its colour from the last book's cover.
- Night: no objects at all, it is for reading in bed.
- Library as home: the current book on the table, large and slightly open; the others on a shelf below it. A phone shows the table, a computer shows the room.
- "Each theme is a room", in full. Set aside for now in favour of a few things around the book.
- More handwriting fonts: Mynerve, Kalam, Nanum Pen Script, Handlee.
- Hairline figures elsewhere (index cards, loupe, stack and question mark are in).
- Holding one word of an expression could offer the whole expression.
- Whole sentences: dropped, because good ones need a paid translator.
