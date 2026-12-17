/** From Egri csillagok by Géza Gárdonyi, 1901 (public domain). */
const p = (lines: string[]) => lines.map((l) => `<p style="margin:0;text-indent:1.4em">${l}</p>`).join("");

export const DEMO_SECTIONS = [
  p([
    "A falubeli kutyák mérges csaholással ugrálnak körül egy fehér szakállú és nagy hajú zarándokot. Le is húznák róla a csuhát bizonyára, ha nagy, keresztes végű botjával vitézül nem hadonászna maga körül.",
    "Eleinte az út közepén ment, de hogy a nagy, bozontos kutyák mindegyre szaporodtak, óvatosan nekihátrált egy L alakban megszögellő sövénynek, és a hátát abban megvetve várta, hogy valaki előjön, és megszabadítja az ostromtól.",
    "Azonban akik elő is jöttek a nagy ugatásra, azoknak a szeme a faluba vágtató öt magyar vitézre fordul. Egy piros köpenyeges, szőke dalia lovagol elöl. Darutoll a süvegén. Előtte a nyergen keresztbe fektetett puska. Könnyű, meggyszín zekéje alól páncéling csillog. Mögötte négy másik vitéz. Hogy beérkeznek a faluba, jobbra-balra forgatják a fejüket, mintha valami csoda volna annak a falunak minden háza.",
    "A Cecey kapuja előtt egy dárdás parasztember ült. Kövön ült, és szunyókált. A robogásra fölhorkant az álmából. Sietve kitárta a kapu másik szárnyát is, és a lovagok beugrattak a hídon át az udvarra.",
  ]),
  p([
    "Cecey ott gubbaszkodott a szérű árnyékán, mint valami vén sas. Néhány jobbágya nyírt ott birkát. A kezükben olló, az oldalukon kard. Ilyen világ volt akkor Magyarországon!",
    "Cecey meglátta a vitézeket. Fölkelt, és eléjük baktatott. Furcsa járása volt az öregúrnak: az egyik lába nem hajlott térdben, a másik nem hajlott bokában. De hogy is hajlott volna, mikor fából volt mind a kettő. És a jobb keze is hiányzott: a vászonzeke ujja csak lötyögött a csuklóján.",
    "A darutollas vitéz leugrott a lóról, és a lova kantárát az egyik közvitéznek dobta. Ceceyhez sietett.",
    "– Dobó István vagyok – mondotta a süvegét levéve, bokáját összeütve.",
    "Hosszú, csontos legény, de csupa erő minden mozdulata. S a szeme hegyesen néző, erős szürke szem.",
  ]),
];
