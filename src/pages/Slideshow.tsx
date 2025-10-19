import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Settings, Pause, Play } from "lucide-react";
import { toast } from "sonner";

type TransitionEffect = "fade" | "slide" | "zoom" | "blur" | "blur2";

interface SlideshowSettings {
  imageUrl: string;
  speed: number;
  effect: TransitionEffect;
  fillWindow?: boolean;
  noUpscale?: boolean;
  effectDuration?: number; // in Sekunden
}

const Slideshow = () => {
  const navigate = useNavigate();
  const [images, setImages] = useState<string[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [prevIndex, setPrevIndex] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [viewport, setViewport] = useState<{ w: number; h: number }>({ w: window.innerWidth, h: window.innerHeight });
  const [natural, setNatural] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [settings, setSettings] = useState<SlideshowSettings>({
    imageUrl: "",
    speed: 5,
    effect: "fade",
    fillWindow: false,
    noUpscale: false,
    effectDuration: 0.8
  });

  // Build default manifest URL from env if available
  const DEFAULT_IMAGE_MANIFEST = (import.meta as any).env?.VITE_UPLOADS_PUBLIC_BASE
    ? `${((import.meta as any).env.VITE_UPLOADS_PUBLIC_BASE as string).replace(/\/$/, "")}/manifest.json`
    : "";

  useEffect(() => {
    const savedSettings = localStorage.getItem("slideshowSettings");
    if (savedSettings) {
      const parsed = JSON.parse(savedSettings);
      // If no URL stored and env default exists, apply it
      if (!parsed.imageUrl && DEFAULT_IMAGE_MANIFEST) {
        const next = { ...parsed, imageUrl: DEFAULT_IMAGE_MANIFEST } as SlideshowSettings;
        setSettings(next);
        fetchImages(next.imageUrl);
        return;
      }
      setSettings(parsed);
      if (parsed.imageUrl) {
        fetchImages(parsed.imageUrl);
      }
      return;
    }

    // No saved settings: fall back to env default if provided
    if (DEFAULT_IMAGE_MANIFEST) {
      const next = { imageUrl: DEFAULT_IMAGE_MANIFEST, speed: 5, effect: "fade" as TransitionEffect };
      setSettings(next);
      fetchImages(next.imageUrl);
    }
  }, []);

  useEffect(() => {
    const onResize = () => setViewport({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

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
        const apiUrl = usesSimpleFolderApi
          ? `${baseApiUrl}${baseApiUrl.includes('?') ? '&' : '?'}folder=${encodeURIComponent(trimmedUrl)}`
          : baseApiUrl;

        console.log('🔍 Using Gallery API:', apiUrl);
        // If in dev and API is proxied (starts with '/'), also route images through the proxy
        const isDev = (import.meta as any).env?.DEV;
        const proxiedApi = galleryApiUrlEnv && galleryApiUrlEnv.startsWith('/');
        if (isDev && proxiedApi) {
          derivedUploadsBaseNoSlash = '/uploads';
        }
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
            const imageUrls = payload.filter((u: any) => typeof u === 'string');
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
          return urls;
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
        <div className="text-center space-y-6 max-w-3xl">
          <h1 className="text-4xl font-bold bg-gradient-primary bg-clip-text text-transparent">
            CORS-Problem (301 Redirect)
          </h1>
          <div className="space-y-4 text-left bg-card/50 backdrop-blur-sm border border-border rounded-lg p-6">
            <p className="text-muted-foreground">
              Die URL <span className="text-primary font-mono break-all">{settings.imageUrl}</span> macht einen 301 Redirect und verliert dabei die CORS-Header.
            </p>
            <div className="space-y-3">
              <p className="font-semibold text-foreground">Checke folgende Punkte:</p>
              <div className="space-y-3 text-sm">
                <div className="bg-background/50 p-3 rounded border border-border/50">
                  <p className="font-semibold text-foreground mb-1">✅ URL-Format prüfen:</p>
                  <ul className="list-disc list-inside space-y-1 text-muted-foreground ml-2">
                    <li>Verwendet <code className="text-primary">https://</code> (nicht http://)</li>
                    <li>Endet mit <code className="text-primary">/</code> bei Verzeichnissen</li>
                    <li>Korrekte www/non-www Version (wie in Browser-Adresszeile)</li>
                  </ul>
                </div>
                <div className="bg-background/50 p-3 rounded border border-border/50">
                  <p className="font-semibold text-foreground mb-1">⚙️ Server-Konfiguration:</p>
                  <ul className="list-disc list-inside space-y-1 text-muted-foreground ml-2">
                    <li><code className="text-primary">mod_headers</code> muss aktiviert sein</li>
                    <li>.htaccess in korrektem Verzeichnis</li>
                    <li>AllowOverride All für .htaccess</li>
                  </ul>
                </div>
                <div className="bg-background/50 p-3 rounded border border-border/50">
                  <p className="font-semibold text-foreground mb-1">🔍 Browser-Konsole öffnen (F12):</p>
                  <p className="text-muted-foreground ml-2">Die Logs zeigen die genaue Anfrage-URL und Fehlerdetails</p>
                </div>
              </div>
            </div>
          </div>
          <Button 
            onClick={() => navigate("/settings")}
            className="bg-gradient-primary hover:opacity-90 transition-opacity"
          >
            <Settings className="mr-2 h-4 w-4" />
            URL anpassen
          </Button>
        </div>
      </div>
    );
  }

  return (
  <div className="min-h-screen bg-background relative overflow-hidden">
    {/* Header with Controls */}
    <div className="fixed top-0 left-0 right-0 z-50">
      <div className="p-6">
        <div className="flex items-center justify-end max-w-7xl mx-auto">
          <div className="flex gap-3">
            <Button
              onClick={() => setIsPlaying(!isPlaying)}
              size="icon"
              variant="secondary"
              className="backdrop-blur-sm bg-card/50 border border-border hover:bg-card/70 opacity-0 hover:opacity-100 transition-opacity duration-300"
            >
              {isPlaying ? (
                <Pause className="h-4 w-4" />
              ) : (
                <Play className="h-4 w-4" />
              )}
            </Button>
            <Button
              onClick={() => navigate("/settings")}
              size="icon"
              variant="secondary"
              className="backdrop-blur-sm bg-card/50 border border-border hover:bg-card/70 opacity-0 hover:opacity-100 transition-opacity duration-300"
            >
              <Settings className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>

    {/* Image Display */}
    {images.length > 0 ? (
      <div className="relative w-full h-screen flex items-center justify-center overflow-hidden bg-black">
        {/* Logo unten rechts */}
        <img
          src="/Logo_ton.band_weiss.png"
          alt="ton.band"
          className="absolute bottom-8 right-8 h-36 opacity-80 z-10"
        />
        {(settings as any).bgBlurFill && (
          <img
            src={images[currentIndex]}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover blur-2xl opacity-50 scale-105"
          />
        )}
        {/* Vorheriges Bild (blendet aus) */}
        {prevIndex !== null && prevIndex !== currentIndex && (
            <img
              key={`prev-${prevIndex}`}
              src={images[prevIndex]}
              alt=""
              className={`absolute inset-0 ${getFitClass()} animate-fade-out`}
              style={{ animationDuration: `${(settings as any).effectDuration ?? 0.8}s`, zIndex: 1 }}
            />
          )}
          {/* Aktuelles Bild (blendet ein) */}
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
        </div>
      ) : (
        <div className="w-full h-screen flex items-center justify-center">
          <div className="text-center space-y-4">
            <div className="animate-pulse text-primary text-xl">Lade Bilder...</div>
          </div>
        </div>
      )}

      {/* Image Counter */}
      {images.length > 0 && (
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
