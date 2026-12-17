import {
  Alegreya, Alegreya_Sans, Atkinson_Hyperlegible_Next, Bitter, Bricolage_Grotesque,
  EB_Garamond, Gaegu, Hanken_Grotesk, Instrument_Sans, Literata, Patrick_Hand, Source_Serif_4, Vollkorn, Young_Serif,
} from "next/font/google";

// latin-ext carries ő and ű. Only the default landing pair is preloaded; the
// browser fetches any other face the first time something uses it.
const young = Young_Serif({ weight: "400", subsets: ["latin", "latin-ext"], variable: "--font-young" });
const instrument = Instrument_Sans({ subsets: ["latin", "latin-ext"], variable: "--font-instrument" });

const literata = Literata({ subsets: ["latin", "latin-ext"], style: ["normal", "italic"], variable: "--font-literata", preload: false });
const sourceSerif = Source_Serif_4({ subsets: ["latin", "latin-ext"], style: ["normal", "italic"], variable: "--font-source-serif", preload: false });
const garamond = EB_Garamond({ subsets: ["latin", "latin-ext"], style: ["normal", "italic"], variable: "--font-garamond", preload: false });
const vollkorn = Vollkorn({ subsets: ["latin", "latin-ext"], style: ["normal", "italic"], variable: "--font-vollkorn", preload: false });
const bitter = Bitter({ subsets: ["latin", "latin-ext"], style: ["normal", "italic"], variable: "--font-bitter", preload: false });
// Next has no measurements for this one, so it can't size a stand-in and would warn on every build.
const atkinson = Atkinson_Hyperlegible_Next({ subsets: ["latin", "latin-ext"], style: ["normal", "italic"], variable: "--font-atkinson", preload: false, adjustFontFallback: false });
const alegreya = Alegreya({ subsets: ["latin", "latin-ext"], variable: "--font-alegreya", preload: false });
const alegreyaSans = Alegreya_Sans({ weight: ["400", "500", "700"], subsets: ["latin", "latin-ext"], variable: "--font-alegreya-sans", preload: false });
const bricolage = Bricolage_Grotesque({ subsets: ["latin", "latin-ext"], variable: "--font-bricolage", preload: false });
const hanken = Hanken_Grotesk({ subsets: ["latin", "latin-ext"], variable: "--font-hanken", preload: false });
// Handwriting for the margins. The translations are English, so latin is enough.
const pencil = Gaegu({ weight: "700", subsets: ["latin"], variable: "--font-pencil", preload: false });
const pen = Patrick_Hand({ weight: "400", subsets: ["latin"], variable: "--font-pen", preload: false });

export const fontVariables = [young, instrument, literata, sourceSerif, garamond, vollkorn,
  bitter, atkinson, alegreya, alegreyaSans, bricolage, hanken, pencil, pen].map((f) => f.variable).join(" ");
