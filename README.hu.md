# Spotify Lyrics to Discord · Sorjel

[English](README.md) · **Magyar** · [ZIP letöltése](https://github.com/bszedm/spotify-lyrics-to-discord/archive/refs/heads/main.zip)

A Sorjel megjeleníti a Discord-profilodon az aktuális dalszövegsort, a szám címét, a borítót és a lejátszás állását. Windowson fut, az asztali Discord helyi Rich Presence kapcsolatát használja.

| Lejátszás | A Sorjel működése |
| --- | --- |
| Nyitva van a Lyrics Plus szinkronizált nézete | Helyi időzített másolat hiányában az aktív sort olvassa ki |
| A Spotify a tálcán fut | Követi a Lyrics Plusban mentett időzített sorokat, beletekerés után is |
| Számot váltasz | A következő zenét is megosztja a **Leállítás** gomb megnyomásáig |
| Szünetelteted a zenét | A következő engedélyezett frissítéskor törli az aktivitást |

### Első indítás

1. Telepítsd a [Node.js 22 vagy újabb verzióját](https://nodejs.org/), az asztali [Discordot](https://discord.com/download) és a [Spotifyt](https://www.spotify.com/download/windows/). A [Spicetifyban](https://spicetify.app/) engedélyezd a Lyrics Plust. A telepítő az alapértelmezett Windows-mappákat használja.
2. Csomagold ki a ZIP-et egy írható mappába. Indítsd el a **Start.cmd** fájlt rendszergazdai jogok nélkül, és válaszd az **1-es** pontot. Települ a bővítmény, újraindul a Spotify és megnyílik a helyi előnézet. A kezelőfelület magyar nyelvi beállítás esetén magyar, egyébként angol.
3. Indíts el egy megosztható dalt, és nyisd meg a **Lyrics Plus → Synced** nézetet. Ha a megosztás szünetel, kattints a **Sorjel · Megosztás** gombra. Ellenőrizd az előnézetet és zárd be a Ctrl+C billentyűkkel.
4. Hozz létre egy saját alkalmazást a [Discord Developer Portalon](https://discord.com/developers/applications). A **Start.cmd → 3** menüpontban egyszer add meg a számsor formájú **Application ID** értéket. Tokent vagy titkos kulcsot soha ne adj meg. Engedélyezd a Discordban az aktivitás megjelenítését, és hagyd nyitva a konzolt.

**A megosztás automatikusan elindul**, amikor a híd és a bővítmény is fut, kivéve, ha előzőleg leállítottad. A **Sorjel · Leállítás** beállítás újraindítás után is megmarad. A láthatóságot a Discord beállításai szabályozzák.

### Háttérben futtatás

A Lyrics Plusban számonként egyszer mentsd az időzített szöveget. A sikeres mentést a „Lyrics cached” üzenet jelzi. Mentés nélkül a szinkronizált nézetnek nyitva kell maradnia. A híd legfeljebb 20,2 másodpercre tervez előre, és ennyi idő alatt öt frissítést enged. Gyors részeknél sorok maradhatnak ki. A kijelzés késését egy másodperc előnnyel kompenzálja.

Az opcionális automatikus induláshoz futtasd a **Build.cmd** fájlt. Ehhez a Windows .NET Framework 4.x C# fordítója kell. A **Win+R → shell:startup** mappában hozz létre **Sorjel Auto** nevű parancsikont a **SorjelAuto.exe** fájlhoz. Indítsd el egyszer a parancsikont. A figyelő akkor futtatja a hidat, amikor a Spotify és a Discord is nyitva van. A Node.js-t az alapértelmezett Program Files mappában keresi. Egyszerre egy hidat futtass.

### Adatvédelem és hibaelhárítás

- A híd a `127.0.0.1:38764` helyi címen figyel. A `pair.txt` fájlt és a telepített bővítményt tartsd meg magadnak. A nyilvános forrásban csak helyőrző van. A Sorjel nem kér Spotify- vagy Discord-tokent. Más bővítmények külön működnek.
- Ha csak a cím látszik, ellenőrizd, van-e időzített szöveg. Ha semmi nem látszik, nézd meg a Discord adatvédelmi beállításait, az `application-id.txt` tartalmát és a port foglaltságát.
- Eltávolítás előtt zárd be a hidat, majd válaszd a **Start.cmd → 4** pontot. A helyi beállításokat a kicsomagolt mappa törlésével távolíthatod el.
- A `node test.cjs` szimulált ellenőrzéseket futtat, a `node timing-test.cjs` az időzítést hasonlítja össze. Nem kell npm-csomagokat telepíteni.

Független projekt. A kliens módosítására és a dalszöveg megosztására vonatkozhatnak a [Spotify irányelvei](https://www.spotify.com/hu/legal/user-guidelines/), a [Discord feltételei](https://discord.com/terms) és szerzői jogi szabályok. Csak olyan tartalmat ossz meg, amelyre jogosult vagy. A csomag nem tartalmaz dalszöveget vagy hangfelvételt.
