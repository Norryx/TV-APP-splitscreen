# TV Dashboard – prezentace + Spotify (Android TV)

## Intent

Chci vlastní Android TV aplikaci (TCL Android TV / Chromecast s Google TV), která na jedné obrazovce zobrazí:

- **vlevo (~75 %)**: prezentaci (slidy) přes celou výšku,
- **vpravo (~25 %)**: Spotify panel – obal alba, název skladby, interpret, stav přehrávání, průběh.

Vše se ovládá **jedním TV ovladačem**, bez přepínání aplikací:

| Tlačítko | Akce |
|---|---|
| ◀ / ▶ (D-pad) | předchozí / další slide |
| ▲ / ▼ nebo CH+ / CH− | předchozí / další skladba |
| OK (center) | play / pause hudby |
| ⏮ ⏭ ⏯ (media keys) | ovládání Spotify |
| Back (dlouze) | nastavení |

Hudbu fyzicky přehrává **nativní Spotify aplikace na TV (na pozadí)** nebo jiné Spotify Connect zařízení. Moje aplikace ji jen **ovládá přes Spotify Web API** a zobrazuje stav. Vlastní přehrávač (Web Playback SDK) nepoužívat – DRM ve WebView na TV.

Uživatel: jen já (osobní použití), Spotify Premium.

## Tech stack

- **Expo (SDK aktuální) + `react-native-tvos`** (TV fork React Native), TypeScript, Expo prebuild / dev client
- Ovládání: `useTVEventHandler`, focus management přes `TVFocusGuideView`
- Stav: Zustand
- HTTP: fetch + vlastní malý Spotify klient (typované odpovědi)
- Úložiště tokenů: `expo-secure-store`
- Prezentace: **PDF z Google Drive** (např. export z Canvy → PDF → nahrát do Drive složky)
  - Výpis a stažení: Google Drive API v3 s API klíčem (složka sdílená „kdokoli s odkazem“)
  - Render: `react-native-pdf` (jedna stránka = jeden slide, stránkování řízené z kódu)
  - Cache: `expo-file-system` (offline přehrání, re-download jen při změně `modifiedTime`)
- Auth backend: **Cloudflare Worker** (+ KV) pro Spotify OAuth (PKCE), protože na TV není pohodlný prohlížeč
- Build: EAS Build nebo lokální Gradle → APK, sideload přes `adb install`
- Testy: Jest pro logiku (Spotify klient, mapování kláves, slide navigace)

## Architektura

```
[TV app] --polling 1s--> Spotify Web API (/me/player)
   |  └-- POST next/previous/play/pause
   |
   └-- přihlášení: zobrazí QR kód --> [mobil] --> Cloudflare Worker --> Spotify OAuth
                     TV polluje Worker podle session ID a převezme refresh token
```

### Spotify

- Scopes: `user-read-playback-state`, `user-modify-playback-state`, `user-read-currently-playing`
- Endpointy: `GET /v1/me/player`, `POST /v1/me/player/next`, `POST /v1/me/player/previous`, `PUT /v1/me/player/play`, `PUT /v1/me/player/pause`, `GET /v1/me/player/devices`, `PUT /v1/me/player` (transfer na TV zařízení)
- Polling stavu každou 1 s jen když je app v popředí; optimistic update UI po stisku tlačítka
- Automatický refresh access tokenu; 401 → refresh → retry; 429 → respektovat `Retry-After`
- Pokud není aktivní zařízení: v panelu hláška „Spusť Spotify na TV nebo v mobilu“ + volba zařízení v nastavení

### Prezentace (PDF z Google Drive)

Workflow uživatele: Canva → Stáhnout → PDF → nahrát do sdílené Drive složky „TV prezentace“. Nic víc.

- Zdroj = **ID Drive složky** (sdílená „kdokoli s odkazem může zobrazit“). Uloženo v Settings.
- Výpis: `GET https://www.googleapis.com/drive/v3/files?q='<FOLDER_ID>' in parents and mimeType='application/pdf' and trashed=false&fields=files(id,name,modifiedTime,size)&key=<API_KEY>`
- Stažení: `GET https://www.googleapis.com/drive/v3/files/<FILE_ID>?alt=media&key=<API_KEY>` → uložit do cache (`documentDirectory/decks/<id>.pdf`).
- Re-download jen když se změní `modifiedTime`; staré soubory smazat. Bez sítě přehrát z cache.
- Model: `Deck { id, name, modifiedTime, localUri, pageCount }`.
- Render: `react-native-pdf`, `enablePaging`, `horizontal`, `fitPolicy` na šířku panelu; stránku měnit programově (`setPage`) z D-padu; uživatelské gesta/scroll vypnout.
- Výběr prezentace: dlouhé Back → seznam PDF ze složky (název + datum úpravy), D-pad + OK. Poslední zvolená prezentace a stránka se pamatují.
- Tlačítko „Obnovit“ v seznamu (znovu načte složku). Volitelně auto-refresh při startu aplikace.
- Přidání/změna složky: TV zobrazí QR kód → mobil otevře stránku na Workeru → vložit odkaz na Drive složku → TV si ID převezme (stejný session/polling mechanismus jako Spotify login). Fallback: ruční zadání ID v Settings.
- Volitelně auto-advance (interval v sekundách), pauza při ručním ovládání.
- Indikátor `3 / 12` v rohu.
- Chyby: soukromá složka / špatné ID / prázdná složka / poškozené PDF → srozumitelná hláška, app nespadne.

## Plán (fáze)

1. **Scaffold** – Expo + react-native-tvos, TypeScript, ESLint/Prettier, spuštění na Chromecastu s Google TV přes adb, leanback launcher intent v manifestu (ikona/banner na TV ploše).
2. **Layout + ovládání** – 75/25 layout, mock data, mapování kláves ovladače (D-pad, CH, media keys), testy mapování.
3. **Prezentace** – Drive API výpis složky, stažení + cache PDF, render přes `react-native-pdf`, navigace D-padem, seznam prezentací, indikátor, auto-advance.
4. **Spotify auth** – Cloudflare Worker (PKCE, KV, session ID), QR login na TV, uložení tokenů, refresh.
5. **Spotify ovládání + panel** – polling stavu, next/prev/play/pause, obal alba, progress bar, stavy bez zařízení / chyba.
6. **Settings** – Drive složka (QR z mobilu / ruční ID), výběr Spotify zařízení, interval auto-advance, odhlášení, volba rozložení:
   - **Rozdělené** (výchozí): prezentace 75 %, Spotify panel 25 %.
   - **Celá obrazovka**: prezentace 100 %, Spotify jako plovoucí „pill“ dole (ve stylu iPhonu) s obalem, názvem, interpretem, stavem a průběhem. Ovládání zůstává stejné, volba se pamatuje.
7. **Build + nasazení** – release APK, návod na sideload přes ADB, volitelně nastavení jako výchozí launcher (Projectivy).
8. **v2** – Canva Connect API (přímý výběr návrhů), Google Slides, poměr panelů nastavitelný, tmavý/světlý motiv.

## Akceptační kritéria (MVP)

- App se spustí z TV plochy a zobrazí layout 75/25 na 1080p i 4K.
- ◀/▶ přepíná slidy, ▲/▼ přepíná skladby, OK pauzuje – vše do ~300 ms odezvy UI.
- Panel ukazuje aktuální skladbu do 2 s po změně (i když se přepne z mobilu).
- Po restartu TV není nutné se znovu přihlašovat.
- Nové PDF nahrané do Drive složky se po „Obnovit“ objeví v seznamu; PDF s 30+ stranami přepíná stránky plynule.
- Bez sítě / bez aktivního Spotify zařízení app nespadne a zobrazí srozumitelnou hlášku.

## Poznámky pro Claude Code

- Postupuj po fázích, po každé fázi commit a krátké shrnutí.
- Secrets (Spotify client ID/secret, Worker URL) do `.env` / Worker secrets, nikdy do repa.
- Ověř aktuální podmínky Spotify Developer (development mode) a aktuální verzi `react-native-tvos` kompatibilní s Expo SDK, než začneš.
- UI navrhuj pro čtení z gauče: velké fonty, vysoký kontrast, viditelný focus.
