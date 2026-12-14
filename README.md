# TV Dashboard – setup projektu

Android TV aplikace: vlevo prezentace (~75 %), vpravo Spotify panel (~25 %), ovládání jedním TV ovladačem.
Zadání pro vývoj je v [`SPEC.md`](./SPEC.md).

Tento README popisuje, **co musím zařídit já** (účty, nástroje, zařízení) a **jaké MCP servery přidat do Claude Code**.

---

## 1. Lokální prostředí

| Co | Proč | Poznámka |
|---|---|---|
| Node.js LTS + npm | Expo / React Native | `node -v` |
| JDK 17 | Android Gradle build | např. Temurin 17, nastavit `JAVA_HOME` |
| Android Studio | SDK, emulátor, adb | SDK Manager: Android SDK Platform (aktuální), Build-Tools, Platform-Tools |
| Chromecast s Google TV | vývoj a testování na zařízení | ladění přes síť, viz bod 3 |
| `adb` v PATH | instalace APK, logy | `adb devices` |
| Git + GitHub repo | verzování, PR | privátní repo stačí |
| Wrangler CLI | Cloudflare Worker (OAuth) | `npm i -g wrangler` → `wrangler login` |
| EAS CLI (volitelně) | cloud buildy APK | `npm i -g eas-cli` → `eas login` |

## 2. Účty a klíče

### Cloudflare Worker (přihlášení ke Spotify)
Účet na Cloudflare (free tier stačí), pak:

```bash
cd worker
npm install
npx wrangler login
npx wrangler kv namespace create SESSIONS   # vypsané id patří do wrangler.jsonc
npx wrangler deploy                          # vypíše adresu Workeru
npx wrangler secret put SPOTIFY_CLIENT_ID
```

Adresu Workeru ulož do `.env` v kořeni jako `EXPO_PUBLIC_AUTH_WORKER_URL`.

### Spotify Developer
1. https://developer.spotify.com/dashboard → **Create app**, zaškrtnout **Web API**.
2. Redirect URI: `<adresa-workeru>/callback`, pro `wrangler dev` i `http://127.0.0.1:8787/callback`.
3. V **User Management** přidat svůj účet. Je potřeba **Spotify Premium**.
4. **Client ID** patří jen do Workeru (viz výše). Client Secret se nepoužívá (PKCE).

Přihlášení na TV: stisknout OK, naskenovat QR telefonem, porovnat kód a potvrdit. Spotify ho po 180 dnech vyžaduje znovu.

> Podmínky development mode se měnily, při registraci si je ověř.

### Google Drive (prezentace)
1. Na Drive vytvořit složku např. **TV prezentace** → Sdílet → *Kdokoli s odkazem* → *Čtenář*.
2. ID složky = část URL za `/folders/` → do `.env` jako `EXPO_PUBLIC_DRIVE_FOLDER_ID` (nebo později přes QR v aplikaci).
3. https://console.cloud.google.com → nový projekt → povolit **Google Drive API** → Credentials → **API key**.
4. Klíč omezit: *API restrictions* → jen Drive API. Uložit do `.env` jako `EXPO_PUBLIC_GOOGLE_API_KEY`.
5. Workflow: Canva → Stáhnout → **PDF** → nahrát do složky → na TV „Obnovit“.

### Expo (volitelně)
- Účet na expo.dev, pokud budu buildit přes EAS.

## 3. Televize (TCL / Chromecast s Google TV)

1. Nastavení → Systém → Informace → 7× kliknout na **Sestavení (Build)** → zapnou se Možnosti pro vývojáře.
2. Možnosti pro vývojáře → zapnout **Ladění USB** a **ADB přes síť / Síťové ladění**.
3. Zjistit IP televize, pak z PC:
   ```bash
   adb connect <IP_TV>:5555
   adb devices          # potvrdit povolení na TV
   ```
4. Na TV nainstalovat a přihlásit **Spotify** (bude přehrávat na pozadí).
5. (Volitelně) **Projectivy Launcher** pro čistou plochu.

## 4. MCP servery pro Claude Code

Přidávám přes `claude mcp add` (scope `project` → uloží se do `.mcp.json` v repu, ať to má každá session).

| MCP | K čemu | Priorita |
|---|---|---|
| **Context7** | aktuální dokumentace knihoven (Expo, react-native-tvos, Spotify Web API) – omezuje halucinace u verzí | ⭐ nutné |
| **GitHub MCP** | issues, PR, review, práce s repem | ⭐ doporučené |
| **Mobile MCP** (`@mobilenext/mobile-mcp`) | ovládání TV zařízení přes adb: screenshoty, klikání, čtení UI – Claude si ověří layout | ⭐ doporučené |
| **Cloudflare MCP** (oficiální) | Workers, KV, logy (observability) pro OAuth Worker | doporučené |
| **Firecrawl / Fetch** | čtení webové dokumentace, pokud Context7 něco nemá | volitelné |

Příklad přidání (ověř aktuální příkazy v dokumentaci jednotlivých serverů):

```bash
claude mcp add --scope project context7 -- npx -y @upstash/context7-mcp
claude mcp add --scope project mobile -- npx -y @mobilenext/mobile-mcp@latest
claude mcp add --scope project --transport http github https://api.githubcopilot.com/mcp/
claude mcp add --scope project --transport sse cloudflare-observability https://observability.mcp.cloudflare.com/sse
```

Kontrola: v Claude Code `/mcp`.

## 5. Nastavení projektu pro Claude Code

### `CLAUDE.md` (v kořeni repa)
Krátká pravidla, která Claude čte při každé session, např.:

```md
- Zadání: SPEC.md. Pracuj po fázích, po každé fázi commit + shrnutí.
- Stack: Expo + react-native-tvos, TypeScript strict, Zustand.
- Než použiješ API knihovny, ověř ho přes Context7.
- UI testuj na fyzickém Chromecastu s Google TV (adb přes síť) přes mobile MCP (screenshot po každé změně layoutu).
- Secrets jen v .env / wrangler secrets. Nikdy necommituj .env.
- Příkazy: `npx expo run:android`, `npm test`, `npm run lint`, `cd worker && wrangler dev`.
```

### `.claude/settings.json` – povolené příkazy
Aby se Claude neptal na každý běžný příkaz:

```json
{
  "permissions": {
    "allow": [
      "Bash(npm *)", "Bash(npx expo *)", "Bash(adb *)",
      "Bash(git status)", "Bash(git diff *)", "Bash(git add *)", "Bash(git commit *)",
      "Bash(wrangler dev*)"
    ],
    "deny": ["Bash(wrangler secret *)", "Read(.env)"]
  }
}
```

### `.env.example` (commitnout) / `.env` (necommitovat)
```
EXPO_PUBLIC_AUTH_WORKER_URL=
EXPO_PUBLIC_GOOGLE_API_KEY=
EXPO_PUBLIC_DRIVE_FOLDER_ID=
```

### `.gitignore`
Přidat: `.env`, `android/`, `ios/` (pokud prebuild generuji), `*.apk`, `.wrangler/`.

## 6. Checklist před prvním spuštěním Claude Code

- [ ] Node, JDK 17, Android Studio, Chromecast se zapnutým laděním přes síť
- [ ] `adb devices` vidí Chromecast
- [ ] Spotify app vytvořená, Client ID ve Workeru, můj účet v User Management
- [ ] Cloudflare účet + `wrangler login`
- [ ] Drive složka sdílená odkazem, Drive API key v `.env`, testovací PDF ve složce
- [ ] GitHub repo, v něm `SPEC.md`, `CLAUDE.md`, `README.md`, `.env.example`, `.gitignore`
- [ ] MCP přidané a zelené v `/mcp`
- [ ] Spustit: *„Přečti SPEC.md a CLAUDE.md a začni fází 1.“*

## 7. Vývoj

```bash
npm install
npx expo run:android     # build a instalace na připojené zařízení (TV režim zapíná app.json)
npm start                # jen Metro, když už je aplikace nainstalovaná
npm run lint
npm run typecheck
npm test
cd worker && npm test   # testy Workeru
adb shell input keyevent 82   # vývojářské menu (dlouhé Zpět otevírá nastavení s prezentacemi a odhlášením Spotify)
```
