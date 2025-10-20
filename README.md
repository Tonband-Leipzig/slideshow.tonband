# Foto Slideshow (Vite + React + TypeScript)

Moderne, konfigurierbare Slideshow mit weichen Übergängen (Fade, Slide, Zoom, Blur, Cross-Blur), Preloading und responsive Darstellung.

## Features

- Übergangseffekte: `fade`, `slide`, `zoom`, `blur`, `blur2 (Cross-Blur)`
- Zwei-Ebenen-Rendering für nahtlose Wechsel (kein schwarzer Hintergrund)
- Preload der nächsten Bilder
- Einstellungsseite mit Geschwindigkeit, Effekt, Füll-Optionen
- Logo-Einblendung unten rechts (anpassbar)

## Schnellstart

```bash
npm i
npm run dev
```

Öffne anschließend die App im Browser (Standard: http://localhost:8080).

## Standard-Quelle

Ohne gespeicherte Einstellungen nutzt die App automatisch:

```
https://www.tonbandleipzig.de/tonband/uploads/2025/Slideshow/
```

Du kannst in den `Einstellungen` jederzeit eine eigene Quelle setzen.

## Umgebung (optional)

Die App funktioniert ohne Environment-Variablen. Optional nutzbar:

- `VITE_UPLOADS_PUBLIC_BASE` – Basis-URL für Uploads
- `VITE_GALLERY_API_URL` – Galerie-API (z. B. Proxy in Dev)
- `VITE_SERVER_BASE_URL` – Server-Basis für API-Fallbacks

## Build

```bash
npm run build
```

Ergebnis liegt in `dist/`.

## Deploy (Vercel)

- SPA-Rewrite in `vercel.json` vorhanden:

```json
{
  "rewrites": [
    { "source": "/(.*)", "destination": "/" }
  ]
}
```

Sorgt dafür, dass Deep Links wie `/settings` funktionieren.

## Hinweise

- Favicon/OG-/Twitter-Bild: `public/Logo_ton.band_weiss.png`
- Header-Buttons (Play/Settings) erscheinen oben mittig (hover sichtbar).
