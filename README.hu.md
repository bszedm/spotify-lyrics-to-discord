# Spotify Lyrics to Discord · Sorjel

[English](README.md) · **Magyar** · [ZIP letöltése](https://github.com/bszedm/spotify-lyrics-to-discord/archive/refs/heads/main.zip)

A Sorjel megjeleníti a Discord-profilodon az aktuális dalszövegsort, a szám címét, a borítót és a lejátszás állását. Windowson fut, az asztali Discord helyi Rich Presence kapcsolatát használja.

| Lejátszás | A Sorjel működése |
| --- | --- |
| Nyitva van a Lyrics Plus szinkronizált nézete | Helyi időzített másolat hiányában az aktív sort olvassa ki |
| A Spotify a tálcán fut | Követi a Lyrics Plusban mentett időzített sorokat, beletekerés után is |
| Számot váltasz | A következő zenét is megosztja a **Leállítás** gomb megnyomásáig |
| Szünetelteted a zenét | A következő engedélyezett frissítéskor törli az aktivitást |

### Sorjel v1.7.0 · Időzítés

A Spotify profilmenüjében válaszd a **Sorjel · Szinkroneltolás** menüpontot. Az összes időzített szöveget −5000 és +5000 ms között állíthatod. Ha késik, próbáld a −250 értéket. Ha siet, próbáld a +250 értéket. A 0 visszaállítja az alapidőzítést. Az érték hozzáadódik a meglévő időzítési beállításokhoz. A csak képernyőről olvasott, időbélyeg nélküli sorokat nem lehet előrehozni.

A Sorjel legfeljebb 30 másodpercre és 32 sorra tervez előre. Gyors részeknél a borító melletti második sorban előre megjelenhet a következő rövid sor. A Discord egyes nézetei ezt levághatják. A frissítési keret miatt továbbra is maradhatnak ki sorok. A belső óra kis ingadozásokat kiszűr, közepes eltéréseket két minta után korrigál, a nagy ugrásokat azonnal követi.

A Sorjel memóriában tartja az aktuális fájl időzítését. Induláskor 16-os csoportokban hasonlítja össze a korábbi Lyrics Plus-mentések ellenőrzőösszegét a helyi fájlokkal, ha a Web Crypto elérhető. Csak az eltérő vagy hiányzó mentéseket küldi át teljesen. A régi mentések ellenőrzése közben az aktuális dal mentése külön futhat.

### A Discord-aktivitás típusának kiválasztása

A Spotify profilmenüjében nyisd meg a **Sorjel · Aktivitás típusa** almenüt. Válassz a **Playing** (Játszik), **Listening** (Hallgatja, alapértelmezett) és **Watching** (Nézi) között. A pipa mutatja az aktív választást. A Sorjel ezen a gépen megjegyzi a módot, és a következő engedélyezett Discord-frissítéskor elküldi. Ha frissítés után hiányzik a menü, indítsd újra a Spotifyt.

Playing módban az időcsík eltérően jelenhet meg vagy elmaradhat.

#### Hogyan jelenhet meg elsőként a Sorjel játék közben?

Ha azt szeretnéd, hogy a Sorjel legyen az elsődleges aktivitásod, **először a Sorjelt indítsd el, és csak utána a játékot**.

1. Nyisd meg a Discordot és a Spotifyt, majd indíts el egy zenét.
2. Ha a Sorjel nem indul automatikusan, indítsd el kézzel. Várd meg, amíg megjelenik a Discord-profilodon.
3. Most indítsd el a játékot.

Ez a sorrend Playing módban bevált, de az elsőbbség nem garantált. Az aktivitások sorrendjét a Discord határozza meg.

### Ha nincs dalszöveg

A cím, az előadó, az album, a borító és a lejátszás állása az elérhető adatok alapján szöveg nélkül is megjelenik. A Sorjel először a mentett időzített szöveget keresi, utána a Lyrics Plus aktív sorát, végül a Spotify saját megnyitott nézetében kiemelt sort. Lejátszás közben újra ellenőrzi a forrásokat. A Spotify saját nézetének felismerése verziófüggő. A Sorjel nem olvas ki tokent, nem használ belső dalszöveg-API-t és nem tölt le dalszöveget. Ha nincs helyi időzített példány, hagyd nyitva valamelyik szinkronizált nézetet.

### Windows x64 telepítő

**[Sorjel-Setup.exe letöltése](https://github.com/bszedm/spotify-lyrics-to-discord/releases/latest/download/Sorjel-Setup.exe)** · [Kiadások és SHA-256](https://github.com/bszedm/spotify-lyrics-to-discord/releases/latest)

1. Normál felhasználóként indítsd el a telepítőt. Internetkapcsolat és .NET Framework 4.8 kell hozzá. Az EXE nincs digitálisan aláírva. Indítás előtt hasonlítsd össze a `Get-FileHash .\Sorjel-Setup.exe` eredményét a kiadás ellenőrzőösszegével.
2. A [Discord Developer Portalon](https://discord.com/developers/applications) válaszd a **New Application** lehetőséget, adj meg egy nevet, majd másold ki a **General Information → Application ID** számsort. Csak ezt illeszd be. Jelszó, bottoken vagy titkos kulcs nem kell.
3. Válaszd ki, induljon-e a Sorjel a Windowszal, majd kattints a **Telepítés / frissítés** gombra. A hiányzó asztali klienseket a telepítő a WinGet segítségével próbálja telepíteni. Ha ez nem sikerül, telepítsd az [asztali Spotifyt](https://www.spotify.com/download/windows/) és a [Discordot](https://discord.com/download), jelentkezz be, majd próbáld újra. A Spotify normál asztali verzióját használd, és legalább egyszer nyisd meg.
4. A telepítő letölti a saját Node.js futtatókörnyezetét, szükség esetén a Spicetifyt is. Ellenőrzi a letöltéseket, engedélyezi a Lyrics Plust és a Sorjelt, alkalmazza a változásokat, majd elindítja a figyelőt. A Spotify újraindulhat. A Discordban engedélyezd az aktivitás megjelenítését. A megosztás a **Sorjel · Leállítás** gombbal kapcsolható ki.

Frissítéshez indítsd el újra az EXE-t. Ha ZIP-ről váltasz, előtte zárd be a régi SorjelAuto.exe folyamatot és a hidat. A telepítő a régi indítóparancsikon alapján átveheti az Application ID-t. Eltávolításhoz indítsd el a `%LOCALAPPDATA%\Sorjel\Start.cmd` fájlt, és válaszd a **4-es** pontot. A figyelő leállása után törölheted a megmaradt Sorjel mappát. A közös programok és a Lyrics Plus megmaradnak.

### A Lyrics Plus kézi engedélyezése

[A Lyrics Plus a Spicetify része](https://spicetify.app/docs/customization/custom-apps). Ha hiányzik az oldalsávról, először telepítsd a [Spicetify CLI-t](https://spicetify.app/docs/getting-started/). Nyiss egy PowerShell-ablakot normál felhasználóként. Csak legelső telepítéskor futtasd előbb az `& "$env:LOCALAPPDATA\spicetify\spicetify.exe" backup` parancsot.

```powershell
$cli = "$env:LOCALAPPDATA\spicetify\spicetify.exe"
& $cli config custom_apps lyrics-plus
& $cli apply
```

Spotifyban nyisd meg a **Lyrics Plus → Synced** nézetet. Várd meg az időzített sorokat. A Lyrics Plus saját mentésjelzője a Sorjel fájljait nem mutatja.

### Fájlalapú gyorsítótár · 500 MB

A Spotify profilmenüjében a **Sorjel · Automatikus dalszövegmentés** alapból aktív, a megosztástól függetlenül. A **Sorjel · Gyorsítótár mérete** a dalok számát és a fájlok összméretét mutatja. A mentéshez fusson a Sorjel helyi hídja és az asztali Discord. Új számoknál hagyd nyitva a Lyrics Plust, a Spotify ablakát lekicsinyítheted. A már mentett időzített sorokat a Sorjel később a nézet megnyitása nélkül is használja.

Bekapcsolt mentésnél a Sorjel induláskor átmásolja a Lyrics Plus helyi Spotify-dalait. Ellenőrzi a fájlokat, a meglévő eltérő példányokat és az eredeti mentéseket megőrzi. Az időzítés nélküli szövegek is átkerülnek, de soronként nem szinkronizálhatók. A régi tárhely ettől nem ürül ki. A Lyrics Plus saját törlőgombja nem törli a Sorjel fájljait.

A fájlok olvasható JSON formátumban a Lyrics/Cache mappába kerülnek a bridge.cjs mellett (telepítővel %LOCALAPPDATA%\Sorjel\Lyrics\Cache). A korlát 500 000 000 bájt, a kézi .lrc fájlok nélkül. Ha egy dal nem fér be, a Sorjel figyelmeztet és kihagyja. Helyfelszabadítás előtt kapcsold ki az automatikus mentést, készíts biztonsági másolatot, majd helyezd át a kiválasztott JSON-fájlokat. A Lyrics Plusban megmaradt dalok újból átkerülhetnek. Csak tárolásra és megosztásra engedélyezett szöveget használj.

### Másik lehetőség · Telepítés forrásból

Ha az EXE-t használtad, ezt a részt kihagyhatod. Saját telepítőt a forrásmappában lévő `Package.cmd` futtatásával készíthetsz.

1. Telepítsd a [Node.js 22 vagy újabb verzióját](https://nodejs.org/), az asztali [Discordot](https://discord.com/download) és a [Spotifyt](https://www.spotify.com/download/windows/). A [Spicetifyban](https://spicetify.app/) engedélyezd a Lyrics Plust. A telepítő az alapértelmezett Windows-mappákat használja.
2. Csomagold ki a ZIP-et egy írható mappába. Indítsd el a **Start.cmd** fájlt rendszergazdai jogok nélkül, és válaszd az **1-es** pontot. Települ a bővítmény, újraindul a Spotify és megnyílik a helyi előnézet. A kezelőfelület magyar nyelvi beállítás esetén magyar, egyébként angol.
3. Indíts el egy megosztható dalt, és nyisd meg a **Lyrics Plus → Synced** nézetet. Ha a megosztás szünetel, kattints a **Sorjel · Megosztás** gombra. Ellenőrizd az előnézetet és zárd be a Ctrl+C billentyűkkel.
4. Hozz létre egy saját alkalmazást a [Discord Developer Portalon](https://discord.com/developers/applications). A **Start.cmd → 3** menüpontban egyszer add meg a számsor formájú **Application ID** értéket. Tokent vagy titkos kulcsot soha ne adj meg. Engedélyezd a Discordban az aktivitás megjelenítését, és hagyd nyitva a konzolt.

**A megosztás automatikusan elindul**, amikor a híd és a bővítmény is fut, kivéve, ha előzőleg leállítottad. A **Sorjel · Leállítás** beállítás újraindítás után is megmarad. A láthatóságot a Discord beállításai szabályozzák.

### Háttérben futtatás

A Spotify maradjon elindítva. Ha az alábbi két forrás valamelyike elérhető, a tálcára teheted, és a dalszövegnézetet sem kell nyitva hagynod.

1. **Saját időzített fájlok.** Az EXE telepítése után a Win+R billentyűkkel nyisd meg a `%LOCALAPPDATA%\Sorjel\Lyrics` mappát. Forrásból futtatva a `bridge.cjs` mellett hozz létre egy `Lyrics` mappát. A legfeljebb 512 KiB méretű UTF-8 fájl neve legyen `Előadó - Cím.lrc` vagy `<Spotify-számazonosító>.lrc` (22 karakteres azonosító). A tiltott fájlnévkarakterek helyére írj aláhúzást. Az azonosítóval egyező fájl elsőbbséget élvez. Az időbélyeg formátuma `[mm:ss.xx]`. A telepítési mappa törlése előtt mentsd el a saját fájljaidat.
2. **Lyrics Plus.** A betöltött időzített szöveget a Sorjel automatikusan elmenti. Helyi forrás hiányában az élő sorokhoz nyitott szinkronizált nézet kell. Enélkül a Sorjel az elérhető daladatokat mutatja.

A Sorjel a teljes aktuális szám mentett, időzített sorait a helyi memóriába tölti. A saját órája az utolsó ismert lejátszási helyzettől halad, és új Spotify-adat vagy tekerés után korrigál. Ha ismert a szám hossza, a kártya újabb jel nélkül is megmaradhat a dal végéig. Időadatok nélkül a várakozás 15 másodperc. Ha a szünet vagy a számváltás jelzése nem érkezik meg, a régi szám a várt befejezésig látszódhat. A következő dalhoz új Spotify-jelzés kell. A Spotify maradjon elindítva. A szövegből csak az aktuálisan megjelenített rész jut el a Discordhoz. A híd 20,2 másodpercenként öt frissítést enged, így gyors részeknél sorok kimaradhatnak.

Az opcionális automatikus induláshoz futtasd a **Build.cmd** fájlt. Ehhez a Windows .NET Framework 4.x C# fordítója kell. A **Win+R → shell:startup** mappában hozz létre **Sorjel Auto** nevű parancsikont a **SorjelAuto.exe** fájlhoz. Indítsd el egyszer a parancsikont. A figyelő akkor futtatja a hidat, amikor a Spotify és a Discord is nyitva van. A Node.js-t az alapértelmezett Program Files mappában keresi. Egyszerre egy hidat futtass.

### Adatvédelem és hibaelhárítás

- A híd a `127.0.0.1:38764` helyi címen figyel. A `pair.txt` fájlt és a telepített bővítményt tartsd meg magadnak. A nyilvános forrásban csak helyőrző van. A Sorjel nem kér Spotify- vagy Discord-tokent. Más bővítmények külön működnek.
- Ha csak a cím látszik, ellenőrizd, van-e időzített szöveg. Ha semmi nem látszik, nézd meg a Discord adatvédelmi beállításait, az `application-id.txt` tartalmát és a port foglaltságát.
- Eltávolítás előtt zárd be a hidat, majd válaszd a **Start.cmd → 4** pontot. A helyi beállításokat a kicsomagolt mappa törlésével távolíthatod el.
- A `node test.cjs` szimulált ellenőrzéseket futtat, a `node timing-test.cjs` az időzítést hasonlítja össze. Nem kell npm-csomagokat telepíteni.

Független projekt. A kliens módosítására és a dalszöveg megosztására vonatkozhatnak a [Spotify irányelvei](https://www.spotify.com/hu/legal/user-guidelines/), a [Discord feltételei](https://discord.com/terms) és szerzői jogi szabályok. Csak olyan tartalmat ossz meg, amelyre jogosult vagy. A csomag nem tartalmaz dalszöveget vagy hangfelvételt.
