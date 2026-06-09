import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Settings, Pause, Play, EyeOff, Image as ImageIcon, Maximize, Minimize } from "lucide-react";
import { toast } from "sonner";

type TransitionEffect =
  | "fade"
  | "slide"
  | "zoom"
  | "blur"
  | "blur2"
  | "blurZoom"
  | "blurUp"
  | "brightFade"
  | "tiltIn"
  | "desaturateIn"
  | "contrastPopIn";

interface SlideshowSettings {
  imageUrl: string;
  speed: number;
  effect: TransitionEffect;
  fillWindow?: boolean;
  noUpscale?: boolean;
  effectDuration?: number; // in Sekunden
  bgBlurFill?: boolean;
  maxUpscale?: number;
  marqueeEnabled?: boolean;
  marqueeColumns?: number;
  marqueeSpeed?: number;
  marqueeDirection?: "vertical" | "horizontal";
  marqueeItemBase?: number;
  logoUrl?: string;
  logoIntervalMinutes?: number;
  logoEffect?: "none" | "zoomGlow" | "pulseGlow" | "glitch" | "wobble";
  logoDurationSeconds?: number;
  logoAnimationSeconds?: number;
  logoBackgroundOpacity?: number;
  logoEasing?: "linear" | "easeIn" | "easeOut" | "easeInOut";
  logoGlowStrength?: number;
  logoGlowColor?: string;
  logoGlowRadius?: number;
  logoAlwaysVisible?: boolean;
  logoOverlayBackgroundUrl?: string;
  logoOverlayBackgroundEnabled?: boolean;
  showCornerLogo?: boolean;
  cornerLogoUrl?: string;
  cornerLogoEnabled?: boolean;
  cornerLogoPosition?: "bottom-right" | "bottom-left" | "top-right" | "top-left";
  cornerLogoSizePercent?: number;
  logoList?: { url: string; enabled?: boolean }[];
}

const parseHexColor = (hex: string): { r: number; g: number; b: number } | null => {
  const value = hex.trim().replace(/^#/, "");
  if (value.length === 3) {
    const r = parseInt(value[0] + value[0], 16);
    const g = parseInt(value[1] + value[1], 16);
    const b = parseInt(value[2] + value[2], 16);
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
    return { r, g, b };
  }
  if (value.length === 6) {
    const r = parseInt(value.slice(0, 2), 16);
    const g = parseInt(value.slice(2, 4), 16);
    const b = parseInt(value.slice(4, 6), 16);
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
    return { r, g, b };
  }
  return null;
};

const Slideshow = () => {
  const navigate = useNavigate();
  const [images, setImages] = useState<string[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [prevIndex, setPrevIndex] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [viewport, setViewport] = useState<{ w: number; h: number }>({ w: window.innerWidth, h: window.innerHeight });
  const [natural, setNatural] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [showLogoOverlay, setShowLogoOverlay] = useState(false);
  const [hideImages, setHideImages] = useState(false);
  const [currentLogoIndex, setCurrentLogoIndex] = useState(0);
  const [settings, setSettings] = useState<SlideshowSettings>({
    imageUrl: "",
    speed: 5,
    effect: "fade",
    fillWindow: false,
    noUpscale: false,
    effectDuration: 0.8
  });
  const [logoVisible, setLogoVisible] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Performance-Tuning Konstanten
  const MAX_MARQUEE_IMAGES = 80; // harte Obergrenze für DOM/Animation
  const BASELINE_ITEMS = 60; // Basis für Geschwindigkeits-Skalierung

  // Logo-Glow aus Settings ableiten
  const glowStrength = Math.max(0, Math.min(100, (settings as any).logoGlowStrength ?? 80));
  const glowRadius = Math.max(0, Math.min(100, (settings as any).logoGlowRadius ?? 60));
  const glowColorHex = ((settings as any).logoGlowColor as string | undefined) ?? "#ffffff";
  const glowRgb = parseHexColor(glowColorHex) ?? { r: 255, g: 255, b: 255 };
  const glowBlur = 10 + (40 * glowRadius) / 100;
  const glowAlpha = 0.2 + (0.7 * glowStrength) / 100;
  const logoEffect = (settings as any).logoEffect ?? "zoomGlow";
  const baseGlowFilter = `drop-shadow(0 0 ${glowBlur}px rgba(${glowRgb.r}, ${glowRgb.g}, ${glowRgb.b}, ${glowAlpha}))`;
  const glitchFilter =
    "drop-shadow(-2px 0 0 rgba(64, 224, 208, 0.95))" +
    " drop-shadow(2px 0 0 rgba(255, 105, 180, 0.95))" +
    " drop-shadow(0 2px 0 rgba(255, 255, 0, 0.8))";

  // Deterministische Shuffle-Funktion (pro Spalte/Zeile anderer Seed)
  const seededShuffle = (arr: string[], seed: number) => {
    const a = arr.slice();
    let s = seed >>> 0;
    const rand = () => {
      // xorshift32
      s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 0xFFFFFFFF;
    };
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  // Hilfsfunktionen für größenabhängige Berechnung (Slider gesteuert)
  const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
  const getMarqueeBasePct = () => clamp(Number((settings as any).marqueeItemBase ?? 90), 30, 200);
  const computeMarqueeWidthPct = (colIdx: number, idx: number) => {
    const base = getMarqueeBasePct(); // Prozentbreite
    const step = 8; // Variation in %
    const variant = (idx + colIdx) % 3; // 0..2
    const width = base + (variant - 1) * step; // -step, 0, +step
    return clamp(width, 30, 200);
  };
  const computeMarqueeHeightVh = (rowIdx: number, idx: number) => {
    // Ausgangsbasis 22vh entspricht ~90% base -> skaliere proportional
    const basePct = getMarqueeBasePct();
    const baseVh = 22 * (basePct / 90);
    const variant = (idx + rowIdx) % 4; // 0..3
    const stepVh = baseVh * 0.22; // 22% Variation
    const h = baseVh + (variant - 1.5) * stepVh; // symmetrisch um base
    return clamp(h, 6, 60);
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // ignore
    }
  };

  const logoAlwaysVisible = !!(settings as any).logoAlwaysVisible;

  // Kleines Logo unten rechts: neue Settings mit Fallback auf alte Werte
  const effectiveCornerLogoEnabled =
    (settings as any).cornerLogoEnabled ?? (settings as any).showCornerLogo ?? true;
  const effectiveCornerLogoUrl =
    (settings as any).cornerLogoUrl && String((settings as any).cornerLogoUrl).trim().length > 0
      ? String((settings as any).cornerLogoUrl)
      : "/Logo_ton.band_weiss.png";
  const cornerLogoPosition = (settings as any).cornerLogoPosition ?? "bottom-right";
  const cornerLogoSizePercent = clamp(Number((settings as any).cornerLogoSizePercent ?? 100), 40, 200);
  const cornerLogoBaseHeightRem = 9; // entspricht ca. h-36
  const cornerLogoHeightRem = (cornerLogoBaseHeightRem * cornerLogoSizePercent) / 100;
  const cornerLogoPositionClass =
    cornerLogoPosition === "top-left"
      ? "top-8 left-8"
      : cornerLogoPosition === "top-right"
      ? "top-8 right-8"
      : cornerLogoPosition === "bottom-left"
      ? "bottom-8 left-8"
      : "bottom-8 right-8";

  const overlayVisible = logoAlwaysVisible || showLogoOverlay;

  // Aktive Logos für Overlay ermitteln (aus Liste oder Single-URL)
  const rawLogoList = (settings as any).logoList as { url: string; enabled?: boolean }[] | undefined;
  const activeLogos = (rawLogoList && Array.isArray(rawLogoList) && rawLogoList.length > 0
    ? rawLogoList
    : (settings.logoUrl
        ? [{ url: settings.logoUrl, enabled: true }]
        : []
      )
  ).filter((entry) => (entry.enabled ?? true) && (entry.url ?? "").trim().length > 0);

  const currentLogoUrl =
    activeLogos.length > 0
      ? activeLogos[currentLogoIndex % activeLogos.length]?.url
      : settings.logoUrl;

  // Sanftes Einfaden beim Wechsel des Logos (auch im Dauer-Modus)
  useEffect(() => {
    if (!currentLogoUrl) return;
    // Kurz auf 0 setzen und dann wieder auf 1, damit die CSS-Transition greift
    setLogoVisible(false);
    const timeoutId = window.setTimeout(() => {
      setLogoVisible(true);
    }, 30);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [currentLogoUrl, currentLogoIndex]);

  // Default URLs: prefer ENV, otherwise fixed fallback
  const DEFAULT_ENV_MANIFEST = (import.meta as any).env?.VITE_UPLOADS_PUBLIC_BASE
    ? `${((import.meta as any).env.VITE_UPLOADS_PUBLIC_BASE as string).replace(/\/$/, "")}/manifest.json`
    : "";
  const DEFAULT_FALLBACK_URL = "https://tonbandleipzig.de/tonband/server/uploads/2025/Slideshow/";

  useEffect(() => {
    const load = async () => {
      try {
        const base = ((import.meta as any).env?.VITE_SERVER_BASE_URL as string | undefined)?.replace(/\/$/, "") ?? "";
        const url = base + "/Slideshow/get-settings.php";
        const res = await fetch(url, { cache: "no-store" });

        let loaded: Partial<SlideshowSettings> = {};
        if (res.ok) {
          const data = await res.json();
          if (data && typeof data === "object") {
            loaded = data as Partial<SlideshowSettings>;
          }
        }

        const imageUrl = (loaded.imageUrl && String(loaded.imageUrl).trim().length > 0)
          ? String(loaded.imageUrl)
          : (DEFAULT_ENV_MANIFEST || DEFAULT_FALLBACK_URL);

        const next: SlideshowSettings = {
          imageUrl,
          speed: 5,
          effect: "fade",
          ...loaded,
        } as SlideshowSettings;

        setSettings(next);
        if (imageUrl) fetchImages(imageUrl);
      } catch (e) {
        console.error("Failed to load slideshow settings from server", e);
        const imageUrl = DEFAULT_ENV_MANIFEST || DEFAULT_FALLBACK_URL;
        const next: SlideshowSettings = { imageUrl, speed: 5, effect: "fade" } as SlideshowSettings;
        setSettings(next);
        if (imageUrl) fetchImages(imageUrl);
      }
    };

    load();
  }, []);

  useEffect(() => {
    const onResize = () => setViewport({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const onChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  // Logo-Overlay Timer
  useEffect(() => {
    // keine Logos vorhanden → Overlay aus
    if (!settings.logoUrl && activeLogos.length === 0) return;

    const baseDurationMs = (settings.logoDurationSeconds && settings.logoDurationSeconds > 0
      ? settings.logoDurationSeconds
      : 8) * 1000;

    // Dauerhaft sichtbares Overlay: zeigen und Logos im Loop wechseln
    if ((settings as any).logoAlwaysVisible) {
      setShowLogoOverlay(true);

      if (activeLogos.length <= 1) {
        return;
      }

      const loopId = window.setInterval(() => {
        setCurrentLogoIndex((prev) => (prev + 1) % activeLogos.length);
      }, baseDurationMs);

      return () => {
        window.clearInterval(loopId);
      };
    }

    const minutes = settings.logoIntervalMinutes && settings.logoIntervalMinutes > 0
      ? settings.logoIntervalMinutes
      : 5;

    const intervalMs = minutes * 60 * 1000;
    const overlayDurationMs = baseDurationMs;

    let overlayTimeout: number | undefined;

    const triggerOverlay = () => {
      // Beim Start der Overlay-Phase auf das nächste Logo springen (falls mehrere)
      if (activeLogos.length > 1) {
        setCurrentLogoIndex((prev) => (prev + 1) % activeLogos.length);
      }
      setShowLogoOverlay(true);
      overlayTimeout = window.setTimeout(() => {
        setShowLogoOverlay(false);
      }, overlayDurationMs);
    };

    // direkt beim Start einmal anzeigen, danach im Intervall
    triggerOverlay();
    const intervalId = window.setInterval(triggerOverlay, intervalMs);

    return () => {
      window.clearInterval(intervalId);
      if (overlayTimeout) window.clearTimeout(overlayTimeout);
    };
  }, [
    settings.logoUrl,
    settings.logoIntervalMinutes,
    (settings as any).logoDurationSeconds,
    (settings as any).logoAlwaysVisible,
    // Liste beeinflusst Logos; bei Änderung Timer/Effekte neu aufsetzen
    JSON.stringify((settings as any).logoList ?? []),
    activeLogos.length,
  ]);

  // Marquee: Preload größerer Batches, aber begrenzt
  useEffect(() => {
    if (!(settings as any).marqueeEnabled || images.length === 0) return;
    const toPreload = images.slice(0, Math.min(images.length, MAX_MARQUEE_IMAGES));
    // Preload nacheinander, aber ohne zu blockieren
    let idx = 0;
    let canceled = false;
    const pump = () => {
      if (canceled || idx >= toPreload.length) return;
      const img = new Image();
      img.decoding = 'async' as any;
      img.loading = 'eager' as any;
      img.src = toPreload[idx++];
      // kleine Pause, um Mainthread nicht zu fluten
      setTimeout(pump, 0);
    };
    pump();
    return () => { canceled = true; };
  }, [(settings as any).marqueeEnabled, images]);

  const fetchImages = async (url: string) => {
    try {
      // Sanitize and normalize URL: trim whitespace and ensure trailing slash to avoid redirects
      const trimmedUrl = url.trim();
      const isFolder = /\/$/.test(trimmedUrl);
      const normalizedUrl = isFolder ? trimmedUrl : trimmedUrl;

      const token = (import.meta as any).env?.VITE_SERVER_API_TOKEN as string | undefined;
      const uploadsBase = (import.meta as any).env?.VITE_UPLOADS_PUBLIC_BASE as string | undefined;
      const serverBase = (import.meta as any).env?.VITE_SERVER_BASE_URL as string | undefined;
      const galleryApiUrlEnv = (import.meta as any).env?.VITE_GALLERY_API_URL as string | undefined;

      // If the URL points into uploads, use the gallery API to list images.
      // We support either exact match against VITE_UPLOADS_PUBLIC_BASE or generic detection of '/uploads/'.
      const uploadsBaseNorm = uploadsBase ? uploadsBase.replace(/\/$/, "").toLowerCase() : undefined;
      const trimmedLower = trimmedUrl.toLowerCase();
      const uploadsSegment = "/uploads/";
      const uploadsIdx = trimmedLower.indexOf(uploadsSegment);

      let useApi = false;
      let derivedUploadsBaseNoSlash: string | undefined;
      let rel: string | undefined;
      if (isFolder && (serverBase || galleryApiUrlEnv)) {
        if (uploadsBaseNorm && trimmedLower.startsWith(uploadsBaseNorm)) {
          // Matches configured base
          useApi = true;
          derivedUploadsBaseNoSlash = uploadsBase!.replace(/\/$/, "");
          rel = trimmedUrl.substring(uploadsBaseNorm.length).replace(/^\//, "").replace(/\/$/, "");
        } else if (uploadsIdx !== -1) {
          // Generic detection: contains '/uploads/' somewhere
          useApi = true;
          // Base up to '/uploads'
          const basePart = trimmedUrl.substring(0, uploadsIdx + "/uploads".length);
          derivedUploadsBaseNoSlash = basePart.replace(/\/$/, "");
          rel = trimmedUrl.substring(uploadsIdx + uploadsSegment.length).replace(/\/$/, "");
        }
      }

      if (useApi && rel != null && derivedUploadsBaseNoSlash) {
        const parts = rel.length ? rel.replace(/^\//, "").split("/").map(p => {
          try { return decodeURIComponent(p); } catch { return p; }
        }) : [];

        const baseApiUrl = galleryApiUrlEnv && galleryApiUrlEnv.length
          ? (galleryApiUrlEnv.endsWith('/')
              ? `${galleryApiUrlEnv}gallery-api/list-galleries.php`
              : galleryApiUrlEnv)
          : `${serverBase.replace(/\/$/, "")}/api/gallery-api/list-galleries.php`;

        // Decide API mode: structured galleries list vs simple folder listing
        const usesSimpleFolderApi = /list-images\.php(\?|$)/.test(baseApiUrl);
        // Decide proxied mode first
        const isDev = (import.meta as any).env?.DEV;
        const proxiedApi = !!(galleryApiUrlEnv && galleryApiUrlEnv.startsWith('/'));
        if (proxiedApi) {
          // In proxied mode, always serve uploads via same origin path
          derivedUploadsBaseNoSlash = '/uploads';
        }
        // Build folder parameter
        let folderParam = trimmedUrl;
        if (proxiedApi && rel != null) {
          // Reconstruct as relative: '/uploads/<rel>'
          folderParam = `${derivedUploadsBaseNoSlash}/${rel}`.replace(/\/+/, '/');
        }
        const apiUrl = usesSimpleFolderApi
          ? `${baseApiUrl}${baseApiUrl.includes('?') ? '&' : '?'}folder=${encodeURIComponent(folderParam)}`
          : baseApiUrl;

        console.log('🔍 Using Gallery API:', apiUrl);
        console.log('ℹ️ Derived uploads base:', derivedUploadsBaseNoSlash);
        console.log('ℹ️ Relative path parts:', parts);
        const res = await fetch(apiUrl, { headers: token ? { Authorization: `Bearer ${token}` } : undefined });
        console.log('📡 Response Status:', res.status);
        console.log('📡 Response Headers:', {
          cors: res.headers.get('access-control-allow-origin'),
          contentType: res.headers.get('content-type')
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
        const ct = res.headers.get('content-type') || '';
        if (!ct.includes('application/json')) {
          throw new Error('Server returned non-JSON response from gallery API');
        }
        const payload = await res.json();

        // Simple API: payload is an array of URLs for the given folder
        if (usesSimpleFolderApi) {
          if (Array.isArray(payload)) {
            const imageUrls = payload
              .filter((u: any) => typeof u === 'string')
              .filter((u: string) => !u.toLowerCase().includes('/preview/'));
            const shuffled = imageUrls.sort(() => Math.random() - 0.5);
            setImages(shuffled);
            toast.success(`${shuffled.length} Bilder geladen`);
            return;
          }
          throw new Error('Ungültige Antwort vom einfachen Slideshow-API');
        }

        const galleries = payload;
        if (!Array.isArray(galleries)) throw new Error('Ungültige Galerie-Antwort');

        // Helper to convert gallery entries to absolute URLs
        const toUrls = (gs: any[]) => {
          const urls: string[] = [];
          for (const g of gs) {
            if (Array.isArray(g.images)) {
              const encGallery = String(g.galerie)
                .split("/")
                .map((s) => encodeURIComponent(s))
                .join("/");
              const folder = `${derivedUploadsBaseNoSlash}/${g.jahr}/${encGallery}`.replace(/\/$/, "");
              for (const f of g.images) {
                urls.push(`${folder}/${encodeURIComponent(String(f))}`);
              }
            }
          }
          return urls.filter((u) => !u.toLowerCase().includes('/preview/'));
        };

        if (parts.length >= 2) {
          // Specific gallery: uploads/{year}/{gallery}/
          const year = parts[0];
          const name = parts.slice(1).join("/");
          const match = galleries.find((g: any) => String(g.jahr) === String(year) && String(g.galerie) === String(name));
          if (match && Array.isArray(match.images)) {
            const imageUrls = toUrls([match]);
            const shuffled = imageUrls.sort(() => Math.random() - 0.5);
            setImages(shuffled);
            toast.success(`${shuffled.length} Bilder geladen`);
            return;
          }
          throw new Error('Galerie nicht gefunden oder keine Bilder');
        }

        if (parts.length === 1 && /^\d{4}$/.test(parts[0])) {
          // Year folder: uploads/{year}/ → aggregate all galleries of that year
          const year = parts[0];
          const yearGalleries = galleries.filter((g: any) => String(g.jahr) === String(year));
          const imageUrls = toUrls(yearGalleries);
          const shuffled = imageUrls.sort(() => Math.random() - 0.5);
          setImages(shuffled);
          toast.success(`${shuffled.length} Bilder aus ${year} geladen`);
          return;
        }

        if (parts.length === 0) {
          // Root uploads: aggregate all galleries across all years
          const imageUrls = toUrls(galleries);
          const shuffled = imageUrls.sort(() => Math.random() - 0.5);
          setImages(shuffled);
          toast.success(`${shuffled.length} Bilder geladen`);
          return;
        }
      }

      // Fallback: try manifest.json only when not under uploads base; otherwise fetch URL as-is
      const requestUrl = isFolder ? `${normalizedUrl}manifest.json` : normalizedUrl;
      console.log('🔍 Fetching from:', requestUrl);
      const response = await fetch(requestUrl, { headers: token ? { Authorization: `Bearer ${token}` } : undefined });
      
      console.log('📡 Response Status:', response.status);
      console.log('📡 Response Headers:', {
        cors: response.headers.get('access-control-allow-origin'),
        contentType: response.headers.get('content-type')
      });
      
      if (!response.ok) throw new Error(`HTTP ${response.status}: ${response.statusText}`);

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error(
          'Server returned non-JSON response. Expecting a JSON array of image URLs. ' +
          'Check the endpoint or provide a JSON manifest.'
        );
      }

      const data = await response.json();
      
      if (Array.isArray(data)) {
        const imageUrls = data.map((item: any) => {
          if (typeof item === "string") return item;
          return item.url || item.image || item.src || "";
        }).filter(Boolean);
        
        const shuffled = imageUrls.sort(() => Math.random() - 0.5);
        setImages(shuffled);
        toast.success(`${shuffled.length} Bilder geladen`);
      }
    } catch (error) {
      console.error('❌ Fetch Error:', error);
      if (error instanceof TypeError && error.message.includes("Failed to fetch")) {
        toast.error("CORS-Fehler: Prüfe ob mod_headers aktiviert ist und URL korrekt (https://, trailing /)");
      } else {
        toast.error(`Fehler: ${error instanceof Error ? error.message : 'Unbekannter Fehler'}`);
      }
    }
  };

  const getFitClass = () => {
    const fill = (settings as any).fillWindow;
    // Wenn Fenster füllend: Höhe füllen, mittig, kein Cropping/Verzerrung
    // Blur-Hintergrund füllt optisch den Rest
    if (fill) {
      return 'h-full w-auto max-w-full object-contain m-auto';
    }
    // Standard: einpassen, mittig
    return 'max-w-full max-h-full object-contain m-auto';
  };

  useEffect(() => {
    if (!isPlaying || images.length === 0) return;

    const interval = setInterval(() => {
      setCurrentIndex((prev) => {
        setPrevIndex(prev);
        return (prev + 1) % images.length;
      });
    }, settings.speed * 1000);

    return () => clearInterval(interval);
  }, [isPlaying, images.length, settings.speed]);

  // Preload nächste 3 Bilder
  useEffect(() => {
    if (images.length === 0) return;
    const preloadCount = 3;
    for (let i = 1; i <= preloadCount; i++) {
      const idx = (currentIndex + i) % images.length;
      const img = new Image();
      img.src = images[idx];
    }
  }, [currentIndex, images]);

  const getAnimationClass = () => {
    switch (settings.effect) {
      case "slide":
        return "animate-slide-left";
      case "zoom":
        return "animate-zoom-in";
      case "blur":
        return "animate-blur-in";
      case "blur2":
        return "animate-blur-cross";
      case "blurZoom":
        return "animate-blur-zoom-in";
      case "blurUp":
        return "animate-blur-up-in";
      case "brightFade":
        return "animate-bright-fade-in";
      case "tiltIn":
        return "animate-tilt-in";
      case "desaturateIn":
        return "animate-desaturate-in";
      case "contrastPopIn":
        return "animate-contrast-pop-in";
      default:
        return "animate-fade-in";
    }
  };

  if (!settings.imageUrl) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-6 max-w-2xl mx-auto px-6">
          <h1 className="text-4xl font-bold bg-gradient-primary bg-clip-text text-transparent">
            Foto Slideshow
          </h1>
          <p className="text-muted-foreground">
            Bitte konfiguriere zuerst die Bildquelle in den Einstellungen
          </p>
          <Button 
            onClick={() => navigate("/settings")}
            className="bg-gradient-primary hover:opacity-90 transition-opacity"
          >
            <Settings className="mr-2 h-4 w-4" />
            Zu den Einstellungen
          </Button>
        </div>
      </div>
    );
  }

  if (images.length === 0 && settings.imageUrl) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-6">
        <div className="text-center space-y-6 max-w-2xl">
          <h1 className="text-4xl font-bold bg-gradient-primary bg-clip-text text-transparent">Quelle lädt nicht</h1>
          <p className="text-muted-foreground">
            Aktuelle Quelle:
            <span className="text-primary font-mono break-all ml-2">{settings.imageUrl}</span>
          </p>
          <Button onClick={() => navigate("/settings")} className="bg-gradient-primary hover:opacity-90 transition-opacity">
            <Settings className="mr-2 h-4 w-4" /> Quelle ändern
          </Button>
        </div>
      </div>
    );
  }

  return (
  <div className="min-h-screen bg-background relative overflow-hidden">
    {/* Header with Controls */}
    <div className="fixed top-0 left-0 right-0 z-50 pointer-events-none">
      <div className="absolute top-4 left-1/2 -translate-x-1/2 flex items-center justify-center gap-3">
            <Button
              onClick={() => setIsPlaying(!isPlaying)}
              size="icon"
              variant="secondary"
              className="pointer-events-auto backdrop-blur-sm bg-card/50 border border-border hover:bg-card/70 opacity-0 hover:opacity-100 transition-opacity duration-300"
            >
              {isPlaying ? (
                <Pause className="h-4 w-4" />
              ) : (
                <Play className="h-4 w-4" />
              )}
            </Button>
            <Button
              onClick={() =>
                setSettings((prev) => ({
                  ...(prev as any),
                  logoAlwaysVisible: !((prev as any).logoAlwaysVisible),
                }))
              }
              size="icon"
              variant="secondary"
              className={
                "pointer-events-auto backdrop-blur-sm bg-card/50 border border-border opacity-0 hover:opacity-100 transition-colors transition-opacity duration-300 " +
                ((settings as any).logoAlwaysVisible
                  ? "hover:bg-emerald-600/80 hover:border-emerald-500"
                  : "hover:bg-red-600/80 hover:border-red-500")
              }
              title={
                (settings as any).logoAlwaysVisible
                  ? "Logo-Overlay dauerhaft sichtbar (aktiv). Klick zum Deaktivieren."
                  : "Logo-Overlay zeitgesteuert (inaktiv). Klick für dauerhaft sichtbar."
              }
            >
              {(settings as any).logoAlwaysVisible ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <ImageIcon className="h-4 w-4" />
              )}
            </Button>
            <Button
              onClick={toggleFullscreen}
              size="icon"
              variant="secondary"
              className="pointer-events-auto backdrop-blur-sm bg-card/50 border border-border hover:bg-card/70 opacity-0 hover:opacity-100 transition-opacity duration-300"
              title={isFullscreen ? "Vollbild beenden" : "Vollbild"}
            >
              {isFullscreen ? (
                <Minimize className="h-4 w-4" />
              ) : (
                <Maximize className="h-4 w-4" />
              )}
            </Button>
            <Button
              onClick={() => navigate("/settings")}
              size="icon"
              variant="secondary"
              className="pointer-events-auto backdrop-blur-sm bg-card/50 border border-border hover:bg-card/70 opacity-0 hover:opacity-100 transition-opacity duration-300"
            >
              <Settings className="h-4 w-4" />
            </Button>
      </div>
    </div>

  {/* Image Display */}
  {images.length > 0 ? (
    (settings as any).marqueeEnabled ? (
      <div className="relative w-full h-screen overflow-hidden bg-black">
        {/* Logo unten rechts */}
        {effectiveCornerLogoEnabled && (
          <img
            src={effectiveCornerLogoUrl}
            alt="ton.band"
            className={`absolute opacity-80 z-10 ${cornerLogoPositionClass}`}
            style={{ height: `${cornerLogoHeightRem}rem` }}
          />
        )}
        {/* Marquee Layout: vertikal (Spalten) oder horizontal (Zeilen) */}
        {((settings as any).marqueeDirection ?? 'vertical') === 'vertical' ? (
          <div className="absolute inset-0 flex items-stretch justify-center gap-8 px-8 marquee-column">
            {(() => {
              const cols = Math.max(1, (settings as any).marqueeColumns ?? 3);
              const limited = images.slice(0, Math.min(images.length, MAX_MARQUEE_IMAGES));
              const baseShuffled = seededShuffle(limited, 777);
              return Array.from({ length: cols }).map((_, colIdx) => {
                const base = Math.max(10, Number((settings as any).marqueeSpeed ?? 50));
                const vary = (colIdx % 3) * 6;
                const offset = (Math.floor((colIdx / cols) * baseShuffled.length) + (colIdx * 7)) % baseShuffled.length;
                const rotated = baseShuffled.slice(offset).concat(baseShuffled.slice(0, offset));
                const dup = rotated.concat(rotated);
                const duration = (base + vary) * Math.max(1, dup.length / BASELINE_ITEMS);
                return (
                  <div
                    key={`col-${colIdx}`}
                    className="relative h-full w-[22vw] min-w-[220px] max-w-[360px]"
                    style={{ ["--marquee-duration" as any]: `${duration}s` }}
                  >
                    <div className="animate-marquee-up absolute top-0 left-0 right-0 will-change-transform" style={{ transform: 'translateZ(0)' }}>
                      {dup.map((src, idx) => (
                        <div key={`col-${colIdx}-img-${idx}`} className="mb-6 flex items-center justify-center">
                          <img
                            src={src}
                            alt=""
                            className="w-full h-auto object-cover rounded-lg shadow-md marquee-item"
                            style={{ width: `${computeMarqueeWidthPct(colIdx, idx)}%` }}
                            loading={idx < 10 ? 'eager' : 'lazy'}
                            decoding="async"
                            fetchPriority={idx < 6 ? ('high' as any) : ('low' as any)}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                );
              });
            })()}
          </div>
        ) : (
            <div className="absolute inset-0 flex flex-col items-stretch justify-center gap-8 py-8 marquee-row">
              {(() => {
                const rows = Math.max(1, (settings as any).marqueeColumns ?? 3);
                const limited = images.slice(0, Math.min(images.length, MAX_MARQUEE_IMAGES));
                const baseShuffled = seededShuffle(limited, 1337);
                return Array.from({ length: rows }).map((_, rowIdx) => {
                  const base = Math.max(10, Number((settings as any).marqueeSpeed ?? 50));
                  const vary = (rowIdx % 3) * 6;
                  // Rotationsversatz pro Zeile zur Entkopplung nebeneinander liegender Bilder
                  const offset = (Math.floor((rowIdx / rows) * baseShuffled.length) + (rowIdx * 11)) % baseShuffled.length;
                  const rotated = baseShuffled.slice(offset).concat(baseShuffled.slice(0, offset));
                  const dup = rotated.concat(rotated);
                  const duration = (base + vary) * Math.max(1, dup.length / BASELINE_ITEMS);
                  return (
                    <div key={`row-${rowIdx}`} className="relative w-full">
                      <div
                        className="animate-marquee-left flex items-center gap-6 will-change-transform"
                        style={{ ["--marquee-duration" as any]: `${duration}s`, transform: 'translateZ(0)', width: '200%' }}
                      >
                        {dup.map((src, idx) => (
                          <img
                            key={`row-${rowIdx}-img-${idx}`}
                            src={src}
                            alt=""
                            className="object-cover rounded-lg shadow-md marquee-item"
                            style={{ height: `${computeMarqueeHeightVh(rowIdx, idx)}vh` }}
                            loading={idx < 12 ? 'eager' : 'lazy'}
                            decoding="async"
                            fetchPriority={idx < 6 ? ('high' as any) : ('low' as any)}
                          />
                        ))}
                      </div>
                    </div>
                  );
                });
              })()}
            </div>
          )}
        </div>
      ) : (
        <div className="relative w-full h-screen flex items-center justify-center overflow-hidden bg-black">
          {/* Logo unten rechts (statisches Branding) */}
          {effectiveCornerLogoEnabled && (
            <img
              src={effectiveCornerLogoUrl}
              alt="ton.band"
              className={`absolute opacity-80 z-10 ${cornerLogoPositionClass}`}
              style={{ height: `${cornerLogoHeightRem}rem` }}
            />
          )}
          {(settings as any).bgBlurFill && !hideImages && !overlayVisible && (
            <img
              src={images[currentIndex]}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover blur-2xl opacity-50 scale-105"
            />
          )}
          {/* Vorheriges Bild (blendet aus) */}
          {prevIndex !== null && prevIndex !== currentIndex && !hideImages && !overlayVisible && (
              <img
                key={`prev-${prevIndex}`}
                src={images[prevIndex]}
                alt=""
                className={`absolute inset-0 ${getFitClass()} animate-fade-out`}
                style={{ animationDuration: `${(settings as any).effectDuration ?? 0.8}s`, zIndex: 1 }}
              />
            )}
            {/* Aktuelles Bild (blendet ein) */}
            {!hideImages && !overlayVisible && (
              <img
                key={currentIndex}
                src={images[currentIndex]}
                alt={`Slide ${currentIndex + 1}`}
                className={`absolute inset-0 ${getFitClass()} ${getAnimationClass()}`}
                style={{ animationDuration: `${(settings as any).effectDuration ?? 0.8}s`, zIndex: 2 }}
                onLoad={(e) => {
                  const img = e.currentTarget as HTMLImageElement;
                  setNatural({ w: img.naturalWidth, h: img.naturalHeight });
                }}
              />
            )}
            {/* Logo-Overlay über der Slideshow */}
            {currentLogoUrl && (
              <div
                className="absolute inset-0 z-30 flex items-center justify-center overflow-hidden"
                style={{
                  backgroundColor: `rgba(0,0,0,${Math.max(0, Math.min(100, settings.logoBackgroundOpacity ?? 95)) / 100})`,
                  opacity: overlayVisible ? 1 : 0,
                  transition: `opacity ${(settings.logoAnimationSeconds ?? 1.8)}s ease-out`,
                  pointerEvents: overlayVisible ? "auto" : "none",
                }}
              >
                {settings.logoOverlayBackgroundUrl && (settings as any).logoOverlayBackgroundEnabled !== false && (
                  <img
                    src={settings.logoOverlayBackgroundUrl}
                    alt="Logo Overlay Hintergrund"
                    className="absolute inset-0 w-full h-full object-cover"
                    style={{ zIndex: 0, opacity: 0.8 }}
                  />
                )}
                {logoEffect === "glitch" ? (
                  // Mehrschichtiges Glitch-Rendering mit extra Padding gegen Clipping
                  <div
                    className="relative"
                    style={{
                      width: '90vw',
                      height: '90vh',
                      padding: '8vh 8vw',
                      overflow: 'visible',
                      opacity: logoVisible ? 1 : 0,
                      transition: `opacity ${settings.logoAnimationSeconds ?? 1.8}s ease-in-out`,
                    }}
                  >
                    <div className="relative w-full h-full" style={{ overflow: 'visible' }}>
                      {/* Basis-Logo (weiß, leichtes Jitter) */}
                      <img
                        key={`logo-glitch-base-${currentLogoIndex}`}
                        src={currentLogoUrl}
                        alt="Logo Base"
                        className="absolute w-full h-full object-contain animate-logo-glitch-base"
                        style={{
                          filter: baseGlowFilter,
                          zIndex: 1,
                          top: 0,
                          left: 0,
                        }}
                      />
                      {/* Türkis-Ebene (Cyan-Kanal) */}
                      <img
                        src={currentLogoUrl}
                        alt=""
                        aria-hidden="true"
                        className="absolute w-full h-full object-contain animate-logo-glitch-cyan"
                        style={{
                          filter: 'drop-shadow(-5px 0 0 rgba(0, 255, 255, 1)) brightness(1.5)',
                          opacity: 0.9,
                          zIndex: 2,
                          top: 0,
                          left: 0,
                        }}
                      />
                      {/* Pink-Ebene (Magenta-Kanal) */}
                      <img
                        src={currentLogoUrl}
                        alt=""
                        aria-hidden="true"
                        className="absolute w-full h-full object-contain animate-logo-glitch-magenta"
                        style={{
                          filter: 'drop-shadow(5px 0 0 rgba(255, 0, 255, 1)) brightness(1.5)',
                          opacity: 0.9,
                          zIndex: 3,
                          top: 0,
                          left: 0,
                        }}
                      />
                      {/* Gelb-Ebene (Yellow-Kanal) */}
                      <img
                        src={currentLogoUrl}
                        alt=""
                        aria-hidden="true"
                        className="absolute w-full h-full object-contain animate-logo-glitch-yellow"
                        style={{
                          filter: 'drop-shadow(0 4px 0 rgba(255, 255, 0, 0.95)) brightness(1.4)',
                          opacity: 0.8,
                          zIndex: 4,
                          top: 0,
                          left: 0,
                        }}
                      />
                    </div>
                  </div>
                ) : (
                  // Einfaches Logo für alle anderen Effekte
                  <img
                    key={`logo-main-${currentLogoIndex}`}
                    src={currentLogoUrl}
                    alt="Logo Overlay"
                    className={`max-w-[70vw] max-h-[70vh] object-contain ${
                      logoEffect === "pulseGlow"
                        ? "animate-logo-glow-pulse"
                        : logoEffect === "wobble"
                        ? "animate-logo-wobble"
                        : "animate-zoom-in"
                    }`}
                    style={{
                      animationDuration: `${settings.logoAnimationSeconds ?? 1.8}s`,
                      animationTimingFunction:
                        settings.logoEasing === "linear"
                          ? "linear"
                          : settings.logoEasing === "easeIn"
                          ? "cubic-bezier(0.5, 0, 1, 1)"
                          : settings.logoEasing === "easeOut"
                          ? "cubic-bezier(0, 0, 0.25, 1)"
                          : "cubic-bezier(0.42, 0, 0.58, 1)",
                      filter: baseGlowFilter,
                      opacity: logoVisible ? 1 : 0,
                      transition: `opacity ${settings.logoAnimationSeconds ?? 1.8}s ease-in-out`,
                    }}
                  />
                )}
              </div>
            )}
          </div>
      )
    ) : (
        <div className="w-full h-screen flex items-center justify-center">
          <div className="text-center space-y-4">
            <div className="animate-pulse text-primary text-xl">Lade Bilder...</div>
          </div>
        </div>
      )}

      {/* Image Counter (ausgeblendet im Marquee-Modus) */}
      {images.length > 0 && !(settings as any).marqueeEnabled && (
        <div className="absolute bottom-6 left-0 right-0 text-center">
          <div className="inline-block px-4 py-2 backdrop-blur-sm bg-card/50 border border-border rounded-full text-sm text-muted-foreground">
            {currentIndex + 1} / {images.length}
          </div>
        </div>
      )}
    </div>
  );
};

export default Slideshow;
