import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Card } from "@/components/ui/card";
import { ArrowLeft, Save, Plus, Minus } from "lucide-react";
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
  maxUpscale?: number; // 1.0 = keine Vergrößerung, >1 erlaubt
  marqueeEnabled?: boolean;
  marqueeColumns?: number;
  marqueeSpeed?: number; // Sekunden pro halbe Strecke (Loop)
  marqueeDirection?: "vertical" | "horizontal";
  marqueeItemBase?: number; // Basis-Bildgröße in Prozent (50-150)
  logoUrl?: string;
  logoIntervalMinutes?: number; // alle X Minuten Logo-Overlay
  logoEffect?: "none" | "zoomGlow" | "pulseGlow" | "glitch" | "wobble";
  logoDurationSeconds?: number; // wie lange Logo sichtbar ist
  logoAnimationSeconds?: number; // Dauer der Logo-Animation
  logoBackgroundOpacity?: number; // 0-100, Deckkraft des Hintergrunds
  logoEasing?: "linear" | "easeIn" | "easeOut" | "easeInOut";
  logoGlowStrength?: number; // 0-100, Intensität des Glühens
  logoGlowColor?: string; // Hex-Farbe für Glow
  logoGlowRadius?: number; // 0-100, Größe/Radius des Glühens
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

const Settings = () => {
  const navigate = useNavigate();
  const [settings, setSettings] = useState<SlideshowSettings>({
    imageUrl: "https://tonbandleipzig.de/tonband/uploads/2025/Slideshow/",
    speed: 5,
    effect: "fade",
    fillWindow: false,
    noUpscale: false,
    effectDuration: 0.8,
    bgBlurFill: false,
    maxUpscale: 1.8,
    marqueeEnabled: false,
    marqueeColumns: 6,
    marqueeSpeed: 120,
    marqueeDirection: "vertical",
    marqueeItemBase: 90,
    logoUrl: "",
    logoIntervalMinutes: 5,
    logoEffect: "zoomGlow",
    logoDurationSeconds: 8,
    logoAnimationSeconds: 1.8,
    logoBackgroundOpacity: 95,
    logoEasing: "easeInOut",
    logoGlowStrength: 80,
    logoGlowColor: "#ffffff",
    logoGlowRadius: 60,
    logoAlwaysVisible: false,
    logoOverlayBackgroundUrl: "",
    logoOverlayBackgroundEnabled: true,
    showCornerLogo: true,
    cornerLogoUrl: "/Logo_ton.band_weiss.png",
    cornerLogoEnabled: true,
    cornerLogoPosition: "bottom-right",
    cornerLogoSizePercent: 100,
  });

  const [showTransitionCard, setShowTransitionCard] = useState(false);
  const [showMarqueeCard, setShowMarqueeCard] = useState(false);
  const [showLogoCard, setShowLogoCard] = useState(false);
  const [showFillWindowCard, setShowFillWindowCard] = useState(false);
  const [showCornerLogoCard, setShowCornerLogoCard] = useState(false);

  const previewGlowStrength = Math.max(0, Math.min(100, settings.logoGlowStrength ?? 80));
  const previewGlowRadius = Math.max(0, Math.min(100, settings.logoGlowRadius ?? 60));
  const previewGlowColor = settings.logoGlowColor ?? "#ffffff";
  const previewBlurPx = 10 + (40 * previewGlowRadius) / 100;
  const previewOpacity = 0.6 + (0.4 * previewGlowStrength) / 100;
  const previewLogoEffect = settings.logoEffect ?? "zoomGlow";
  const previewBaseFilter = `drop-shadow(0 0 ${previewBlurPx}px ${previewGlowColor})`;
  const previewGlitchFilter =
    "drop-shadow(-2px 0 0 rgba(64, 224, 208, 0.95))" +
    " drop-shadow(2px 0 0 rgba(255, 105, 180, 0.95))" +
    " drop-shadow(0 2px 0 rgba(255, 255, 0, 0.8))";

  useEffect(() => {
    const load = async () => {
      try {
        const base = ((import.meta as any).env?.VITE_SERVER_BASE_URL as string | undefined)?.replace(/\/$/, "") ?? "";
        const url = base + "/Slideshow/get-settings.php";
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        if (data && typeof data === "object") {
          setSettings((prev) => ({ ...prev, ...(data as Partial<SlideshowSettings>) }));
        }
      } catch (e) {
        console.error("Failed to load slideshow settings from server", e);
      }
    };
    load();
  }, []);

  const handleSave = async () => {
    const trimmedUrl = settings.imageUrl.trim();
    if (!trimmedUrl) {
      toast.error("Bitte gib eine URL ein");
      return;
    }

    try {
      new URL(trimmedUrl);
    } catch {
      toast.error("Ungültige URL");
      return;
    }

    try {
      const base = ((import.meta as any).env?.VITE_SERVER_BASE_URL as string | undefined)?.replace(/\/$/, "") ?? "";
      const url = base + "/Slideshow/save-settings.php";

      // Logo-Liste: beim Speichern logoUrl mit erstem aktiven Eintrag synchron halten (für Kompatibilität)
      let logoUrl = settings.logoUrl ?? "";
      if (settings.logoList && settings.logoList.length > 0) {
        const firstActive = settings.logoList.find((l) => (l.enabled ?? true) && (l.url ?? "").trim().length > 0);
        if (firstActive) {
          logoUrl = firstActive.url.trim();
        }
      }

      const payload: SlideshowSettings = {
        ...settings,
        imageUrl: trimmedUrl,
        logoUrl,
      };

      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        toast.error("Server konnte Einstellungen nicht speichern");
        return;
      }

      toast.success("Einstellungen gespeichert");
      navigate("/");
    } catch (e) {
      console.error("Failed to save slideshow settings", e);
      toast.error("Fehler beim Speichern der Einstellungen");
    }
  };

  const effects = [
    { value: "fade" as TransitionEffect, label: "Überblenden", description: "Sanftes Ein- und Ausblenden" },
    { value: "slide" as TransitionEffect, label: "Einsliden", description: "Bilder gleiten von der Seite" },
    { value: "zoom" as TransitionEffect, label: "Zoom", description: "Vergrößerungseffekt" },
    { value: "blur" as TransitionEffect, label: "Blur", description: "Weichzeichner-Effekt" },
    { value: "blur2" as TransitionEffect, label: "Cross-Blur", description: "Bilder verschmelzen mit Blur" },
    { value: "blurZoom" as TransitionEffect, label: "Blur + Zoom", description: "Weichzeichner mit leichtem Zoom-In" },
    { value: "blurUp" as TransitionEffect, label: "Blur Up", description: "Weichzeichner und sanftes Hochfahren" },
    { value: "brightFade" as TransitionEffect, label: "Bright Fade", description: "Helles Einblenden mit sanftem Abdimmen" },
    { value: "tiltIn" as TransitionEffect, label: "Tilt In", description: "Leichter 3D-Kipp-Effekt mit Aufrichten" },
    { value: "desaturateIn" as TransitionEffect, label: "Desaturate In", description: "Von Graustufen zu voller Farbe" },
    { value: "contrastPopIn" as TransitionEffect, label: "Contrast Pop", description: "Kontrast-/Helligkeits-Pop mit kleinem Scale" }
  ];

  return (
    <div className="min-h-screen bg-background py-12 px-4">
      <div className="max-w-2xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Button
            variant="secondary"
            size="icon"
            onClick={() => navigate("/")}
            className="backdrop-blur-sm bg-card border border-border"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold bg-gradient-primary bg-clip-text text-transparent">
              Einstellungen
            </h1>
            <p className="text-muted-foreground">Konfiguriere deine Slideshow</p>
          </div>
        </div>

        {/* Settings Cards */}
        <div className="space-y-6">
          {/* URL Input */}
          <Card className="p-6 border-border bg-card backdrop-blur-sm">
            <div className="space-y-4">
              <div>
                <Label htmlFor="imageUrl" className="text-lg font-semibold">
                  Bild-URL (API)
                </Label>
                <p className="text-sm text-muted-foreground mt-1">
                  Gib die URL ein, von der die Bilder geladen werden sollen
                </p>
              </div>
              <Input
                id="imageUrl"
                type="url"
                placeholder="https://api.example.com/images"
                value={settings.imageUrl}
                onChange={(e) => setSettings({ ...settings, imageUrl: e.target.value })}
                className="bg-background border-border"
              />
              <p className="text-xs text-muted-foreground">
                Die API sollte ein JSON-Array mit Bildern zurückgeben
              </p>
            </div>
          </Card>

          {/* Speed Control */}
          <Card className="p-6 border-border bg-card backdrop-blur-sm">
            <div className="space-y-4">
              <div>
                <Label htmlFor="speed" className="text-lg font-semibold">
                  Geschwindigkeit
                </Label>
                <p className="text-sm text-muted-foreground mt-1">
                  Zeit zwischen den Bildern: {settings.speed} Sekunden
                </p>
              </div>
              <Slider
                id="speed"
                min={2}
                max={15}
                step={1}
                value={[settings.speed]}
                onValueChange={(value) => setSettings({ ...settings, speed: value[0] })}
                className="py-4"
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Schnell (2s)</span>
                <span>Langsam (15s)</span>
              </div>
            </div>
          </Card>

          {/* Transition Effects */}
          <Card className="p-6 border-border bg-card backdrop-blur-sm">
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <div className="flex-1">
                  <Label className="text-lg font-semibold">
                    Übergangseffekt
                  </Label>
                  <p className="text-sm text-muted-foreground mt-1">
                    Wähle den Effekt für den Bildwechsel
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={showTransitionCard ? "Bereich einklappen" : "Bereich ausklappen"}
                  aria-expanded={showTransitionCard}
                  onClick={() => setShowTransitionCard((v) => !v)}
                  className="h-8 w-8 inline-flex items-center justify-center rounded-full border border-border bg-background hover:bg-accent transition-colors"
                >
                  {showTransitionCard ? <Minus className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                </button>
              </div>
              {showTransitionCard && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {effects.map((effect) => (
                    <button
                      key={effect.value}
                      onClick={() => setSettings({ ...settings, effect: effect.value })}
                      className={`p-4 rounded-lg border-2 transition-all text-left ${
                        settings.effect === effect.value
                          ? "border-primary bg-primary/10 shadow-glow"
                          : "border-border bg-background hover:border-primary/50"
                      }`}
                    >
                      <div className="font-medium">{effect.label}</div>
                      <div className="text-sm text-muted-foreground mt-1">
                        {effect.description}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </Card>

          {/* Marquee (mehrere Bilder automatisch scrollend) */}
          <Card className="p-6 border-border bg-card backdrop-blur-sm">
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-3 flex-1">
                  <input
                    id="marqueeEnabled"
                    type="checkbox"
                    checked={!!settings.marqueeEnabled}
                    onChange={(e) => setSettings({ ...settings, marqueeEnabled: e.target.checked })}
                    className="h-4 w-4"
                  />
                  <Label htmlFor="marqueeEnabled" className="text-lg font-semibold">Marquee Modus (mehrere Bilder)</Label>
                </div>
                <button
                  type="button"
                  aria-label={showMarqueeCard ? "Bereich einklappen" : "Bereich ausklappen"}
                  aria-expanded={showMarqueeCard}
                  onClick={() => setShowMarqueeCard((v) => !v)}
                  className="h-8 w-8 inline-flex items-center justify-center rounded-full border border-border bg-background hover:bg-accent transition-colors"
                >
                  {showMarqueeCard ? <Minus className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                </button>
              </div>
              {showMarqueeCard && (
                <>
                  <div className="flex flex-wrap items-center gap-4 -mt-1">
                    <div className="flex items-center gap-2">
                      <input
                        id="dir-vertical"
                        type="radio"
                        name="marqueeDirection"
                        checked={(settings.marqueeDirection ?? 'vertical') === 'vertical'}
                        onChange={() => setSettings({ ...settings, marqueeDirection: 'vertical' })}
                      />
                      <Label htmlFor="dir-vertical">Vertikal</Label>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        id="dir-horizontal"
                        type="radio"
                        name="marqueeDirection"
                        checked={(settings.marqueeDirection ?? 'vertical') === 'horizontal'}
                        onChange={() => setSettings({ ...settings, marqueeDirection: 'horizontal' })}
                      />
                      <Label htmlFor="dir-horizontal">Horizontal</Label>
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Vertikal: Bilder laufen von unten nach oben. Horizontal: von rechts nach links.
                  </p>
                  <div className="pt-2">
                    <Label htmlFor="marqueeColumns" className="text-sm font-medium">
                      {(settings.marqueeDirection ?? 'vertical') === 'vertical' ? 'Spalten' : 'Zeilen'}: {settings.marqueeColumns ?? 3}
                    </Label>
                    <Slider
                      id="marqueeColumns"
                      min={1}
                      max={6}
                      step={1}
                      value={[settings.marqueeColumns ?? 3]}
                      onValueChange={(v) => setSettings({ ...settings, marqueeColumns: v[0] })}
                    />
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>1</span>
                      <span>6</span>
                    </div>
                  </div>
                  <div className="pt-2">
                    <Label htmlFor="marqueeItemBase" className="text-sm font-medium">
                      Bildgröße: {(settings.marqueeItemBase ?? 90)}%
                    </Label>
                    <Slider
                      id="marqueeItemBase"
                      min={50}
                      max={150}
                      step={5}
                      value={[settings.marqueeItemBase ?? 90]}
                      onValueChange={(v) => setSettings({ ...settings, marqueeItemBase: v[0] })}
                    />
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>Kleiner (50%)</span>
                      <span>Größer (150%)</span>
                    </div>
                  </div>
                  <div className="pt-2">
                    <Label htmlFor="marqueeSpeed" className="text-sm font-medium">
                      Geschwindigkeit: {(settings.marqueeSpeed ?? 120)}s
                    </Label>
                    <Slider
                      id="marqueeSpeed"
                      min={30}
                      max={300}
                      step={10}
                      value={[settings.marqueeSpeed ?? 120]}
                      onValueChange={(v) => setSettings({ ...settings, marqueeSpeed: v[0] })}
                    />
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>Schnell (30s)</span>
                      <span>Sehr langsam (300s)</span>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Hinweis: Im Marquee-Modus wird die normale Einzelbild-Animation überlagert.
                  </p>
                </>
              )}
            </div>
          </Card>

          {/* Logo-Overlay */}
          <Card className="p-6 border-border bg-card backdrop-blur-sm">
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <div className="flex-1">
                  <Label htmlFor="logoUrl" className="text-lg font-semibold">
                    Logo-Overlay
                  </Label>
                  <p className="text-sm text-muted-foreground mt-1">
                    Optionales Logo, das in regelmäßigen Abständen als Overlay eingeblendet wird.
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={showLogoCard ? "Bereich einklappen" : "Bereich ausklappen"}
                  aria-expanded={showLogoCard}
                  onClick={() => setShowLogoCard((v) => !v)}
                  className="h-8 w-8 inline-flex items-center justify-center rounded-full border border-border bg-background hover:bg-accent transition-colors"
                >
                  {showLogoCard ? <Minus className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                </button>
              </div>
              {showLogoCard && (
                <>
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">
                      Logo-URLs
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Du kannst mehrere Logos definieren. Bei jeder Einblendung wird das nächste aktive Logo angezeigt.
                    </p>
                    <div className="space-y-2">
                      {(settings.logoList && settings.logoList.length > 0
                        ? settings.logoList
                        : (settings.logoUrl
                            ? [{ url: settings.logoUrl, enabled: true }]
                            : [{ url: "", enabled: true }]
                          )
                      ).map((entry, index) => (
                        <div key={index} className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={entry.enabled ?? true}
                            onChange={(e) => {
                              const next = (settings.logoList && settings.logoList.length > 0
                                ? [...settings.logoList]
                                : (settings.logoUrl
                                    ? [{ url: settings.logoUrl, enabled: true }]
                                    : [{ url: "", enabled: true }]
                                  )
                              );
                              next[index] = { ...next[index], enabled: e.target.checked };
                              setSettings({ ...settings, logoList: next });
                            }}
                            className="h-4 w-4"
                          />
                          <Input
                            type="url"
                            placeholder="https://example.com/logo.png"
                            value={entry.url ?? ""}
                            onChange={(e) => {
                              const next = (settings.logoList && settings.logoList.length > 0
                                ? [...settings.logoList]
                                : (settings.logoUrl
                                    ? [{ url: settings.logoUrl, enabled: true }]
                                    : [{ url: "", enabled: true }]
                                  )
                              );
                              next[index] = { ...next[index], url: e.target.value };
                              setSettings({ ...settings, logoList: next });
                            }}
                            className="bg-background border-border flex-1"
                          />
                          {index > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                const base = (settings.logoList && settings.logoList.length > 0
                                  ? [...settings.logoList]
                                  : (settings.logoUrl
                                      ? [{ url: settings.logoUrl, enabled: true }]
                                      : [{ url: "", enabled: true }]
                                    )
                                );
                                base.splice(index, 1);
                                setSettings({ ...settings, logoList: base });
                              }}
                              className="text-xs text-muted-foreground hover:text-destructive px-2 py-1 border border-border rounded-md"
                            >
                              Entfernen
                            </button>
                          )}
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          const base = (settings.logoList && settings.logoList.length > 0
                            ? [...settings.logoList]
                            : (settings.logoUrl
                                ? [{ url: settings.logoUrl, enabled: true }]
                                : []
                              )
                          );
                          base.push({ url: "", enabled: true });
                          setSettings({ ...settings, logoList: base });
                        }}
                        className="inline-flex items-center gap-2 text-xs px-2 py-1 rounded-md border border-dashed border-border hover:border-primary/60 hover:text-primary transition-colors"
                      >
                        <Plus className="h-3 w-3" />
                        Weiteres Logo hinzufügen
                      </button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="logoOverlayBackgroundUrl" className="text-sm font-medium">
                      Hintergrund-URL (Overlay)
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Optionales Hintergrundbild, das hinter dem Overlay-Logo angezeigt wird.
                    </p>
                    <div className="flex flex-col gap-2">
                      <Input
                        id="logoOverlayBackgroundUrl"
                        type="url"
                        placeholder="https://example.com/background.jpg"
                        value={settings.logoOverlayBackgroundUrl ?? ""}
                        onChange={(e) => setSettings({ ...settings, logoOverlayBackgroundUrl: e.target.value })}
                        className="bg-background border-border"
                      />
                      <label className="flex items-center gap-2 text-xs font-medium">
                        <input
                          type="checkbox"
                          checked={settings.logoOverlayBackgroundEnabled ?? true}
                          onChange={(ev) =>
                            setSettings({
                              ...settings,
                              logoOverlayBackgroundEnabled: ev.target.checked,
                            })
                          }
                          className="h-3.5 w-3.5"
                        />
                        <span>Hintergrundbild aktiv</span>
                      </label>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="logoInterval" className="text-sm font-medium">
                      Intervall
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Alle {settings.logoIntervalMinutes ?? 5} Minuten wird das Logo kurz eingeblendet.
                    </p>
                    <Slider
                      id="logoInterval"
                      min={1}
                      max={30}
                      step={1}
                      value={[settings.logoIntervalMinutes ?? 5]}
                      onValueChange={(v) => setSettings({ ...settings, logoIntervalMinutes: v[0] })}
                      className="py-2"
                    />
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>1 Minute</span>
                      <span>30 Minuten</span>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">
                      Effekt
                    </Label>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setSettings({ ...settings, logoEffect: "none" })}
                        className={`px-3 py-2 rounded-md border text-sm transition-all ${
                          (settings.logoEffect ?? "zoomGlow") === "none"
                            ? "border-primary bg-primary/10 shadow-glow"
                            : "border-border bg-background hover:border-primary/50"
                        }`}
                      >
                        Kein Effekt
                      </button>
                      <button
                        type="button"
                        onClick={() => setSettings({ ...settings, logoEffect: "zoomGlow" })}
                        className={`px-3 py-2 rounded-md border text-sm transition-all ${
                          (settings.logoEffect ?? "zoomGlow") === "zoomGlow"
                            ? "border-primary bg-primary/10 shadow-glow"
                            : "border-border bg-background hover:border-primary/50"
                        }`}
                      >
                        Zoom + Glow
                      </button>
                      <button
                        type="button"
                        onClick={() => setSettings({ ...settings, logoEffect: "pulseGlow" })}
                        className={`px-3 py-2 rounded-md border text-sm transition-all ${
                          (settings.logoEffect ?? "zoomGlow") === "pulseGlow"
                            ? "border-primary bg-primary/10 shadow-glow"
                            : "border-border bg-background hover:border-primary/50"
                        }`}
                      >
                        Pulsierendes Glow
                      </button>
                      <button
                        type="button"
                        onClick={() => setSettings({ ...settings, logoEffect: "glitch" })}
                        className={`px-3 py-2 rounded-md border text-sm transition-all ${
                          (settings.logoEffect ?? "zoomGlow") === "glitch"
                            ? "border-primary bg-primary/10 shadow-glow"
                            : "border-border bg-background hover:border-primary/50"
                        }`}
                      >
                        Glitch
                      </button>
                      <button
                        type="button"
                        onClick={() => setSettings({ ...settings, logoEffect: "wobble" })}
                        className={`px-3 py-2 rounded-md border text-sm transition-all ${
                          (settings.logoEffect ?? "zoomGlow") === "wobble"
                            ? "border-primary bg-primary/10 shadow-glow"
                            : "border-border bg-background hover:border-primary/50"
                        }`}
                      >
                        Wobble/Liquid
                      </button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="logoDuration" className="text-sm font-medium">
                      Sichtbarkeitsdauer
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      {settings.logoAlwaysVisible
                        ? "Logo bleibt dauerhaft sichtbar."
                        : `Logo bleibt ca. ${settings.logoDurationSeconds ?? 8}s sichtbar.`}
                    </p>
                    <Slider
                      id="logoDuration"
                      min={2}
                      max={60}
                      step={1}
                      value={[settings.logoDurationSeconds ?? 8]}
                      onValueChange={(v) => setSettings({ ...settings, logoDurationSeconds: v[0] })}
                      className="py-2"
                      disabled={!!settings.logoAlwaysVisible}
                    />
                    <div className="flex justify-between items-center text-xs text-muted-foreground gap-4">
                      <div className="flex justify-between flex-1">
                        <span>2s</span>
                        <span>60s</span>
                      </div>
                      <label className="flex items-center gap-2 whitespace-nowrap">
                        <input
                          type="checkbox"
                          checked={!!settings.logoAlwaysVisible}
                          onChange={(e) =>
                            setSettings({
                              ...settings,
                              logoAlwaysVisible: e.target.checked,
                            })
                          }
                          className="h-3.5 w-3.5"
                        />
                        <span>Dauerhaft sichtbar</span>
                      </label>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="logoAnimation" className="text-sm font-medium">
                      Animationsgeschwindigkeit
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Dauer der Ein-/Ausblend-Animation: {(settings.logoAnimationSeconds ?? 1.8).toFixed(1)}s
                    </p>
                    <Slider
                      id="logoAnimation"
                      min={0.3}
                      max={6}
                      step={0.1}
                      value={[settings.logoAnimationSeconds ?? 1.8]}
                      onValueChange={(v) => setSettings({ ...settings, logoAnimationSeconds: v[0] })}
                      className="py-2"
                    />
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>Schnell</span>
                      <span>Sehr langsam</span>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="logoBackgroundOpacity" className="text-sm font-medium">
                      Hintergrund-Deckkraft
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      0% = komplett durchsichtig, 100% = voll schwarz.
                    </p>
                    <Slider
                      id="logoBackgroundOpacity"
                      min={0}
                      max={100}
                      step={5}
                      value={[settings.logoBackgroundOpacity ?? 95]}
                      onValueChange={(v) => setSettings({ ...settings, logoBackgroundOpacity: v[0] })}
                      className="py-2"
                    />
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>0%</span>
                      <span>100%</span>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="logoGlowStrength" className="text-sm font-medium">
                      Glühstärke
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Wie intensiv der Glow-Effekt um das Logo ist.
                    </p>
                    <Slider
                      id="logoGlowStrength"
                      min={0}
                      max={100}
                      step={5}
                      value={[settings.logoGlowStrength ?? 80]}
                      onValueChange={(v) => setSettings({ ...settings, logoGlowStrength: v[0] })}
                      className="py-2"
                    />
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>Dezent</span>
                      <span>Sehr stark</span>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="logoGlowRadius" className="text-sm font-medium">
                      Glow-Radius
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Wie weit sich der Glow-Rand um das Logo ausbreitet.
                    </p>
                    <Slider
                      id="logoGlowRadius"
                      min={0}
                      max={100}
                      step={5}
                      value={[settings.logoGlowRadius ?? 60]}
                      onValueChange={(v) => setSettings({ ...settings, logoGlowRadius: v[0] })}
                      className="py-2"
                    />
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>Eng</span>
                      <span>Weit</span>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="logoGlowColor" className="text-sm font-medium">
                      Glow-Farbe
                    </Label>
                    <div className="flex items-center gap-3">
                      <input
                        id="logoGlowColor"
                        type="color"
                        value={settings.logoGlowColor ?? "#ffffff"}
                        onChange={(e) => setSettings({ ...settings, logoGlowColor: e.target.value })}
                        className="h-8 w-10 rounded border border-border bg-background p-0"
                      />
                      <Input
                        type="text"
                        value={settings.logoGlowColor ?? "#ffffff"}
                        onChange={(e) => setSettings({ ...settings, logoGlowColor: e.target.value })}
                        className="bg-background border-border h-8 text-xs font-mono"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">
                      Animationskurve
                    </Label>
                    <div className="flex flex-wrap gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => setSettings({ ...settings, logoEasing: "linear" })}
                        className={`px-3 py-2 rounded-md border transition-all ${
                          (settings.logoEasing ?? "easeInOut") === "linear"
                            ? "border-primary bg-primary/10 shadow-glow"
                            : "border-border bg-background hover:border-primary/50"
                        }`}
                      >
                        Linear
                      </button>
                      <button
                        type="button"
                        onClick={() => setSettings({ ...settings, logoEasing: "easeIn" })}
                        className={`px-3 py-2 rounded-md border transition-all ${
                          (settings.logoEasing ?? "easeInOut") === "easeIn"
                            ? "border-primary bg-primary/10 shadow-glow"
                            : "border-border bg-background hover:border-primary/50"
                        }`}
                      >
                        Ease-In
                      </button>
                      <button
                        type="button"
                        onClick={() => setSettings({ ...settings, logoEasing: "easeOut" })}
                        className={`px-3 py-2 rounded-md border transition-all ${
                          (settings.logoEasing ?? "easeInOut") === "easeOut"
                            ? "border-primary bg-primary/10 shadow-glow"
                            : "border-border bg-background hover:border-primary/50"
                        }`}
                      >
                        Ease-Out
                      </button>
                      <button
                        type="button"
                        onClick={() => setSettings({ ...settings, logoEasing: "easeInOut" })}
                        className={`px-3 py-2 rounded-md border transition-all ${
                          (settings.logoEasing ?? "easeInOut") === "easeInOut"
                            ? "border-primary bg-primary/10 shadow-glow"
                            : "border-border bg-background hover:border-primary/50"
                        }`}
                      >
                        Ease-In-Out
                      </button>
                    </div>
                  </div>
                  <div className="mt-4">
                    <Label className="text-sm font-medium mb-2 block">Vorschau</Label>
                    <div className="relative w-full h-40 rounded-lg border border-dashed border-border bg-black flex items-center justify-center overflow-hidden">
                      {settings.logoUrl ? (
                        previewLogoEffect === "glitch" ? (
                          <div className="relative" style={{ width: '100%', height: '100%', padding: '15px', overflow: 'visible' }}>
                            <div className="relative w-full h-full" style={{ overflow: 'visible' }}>
                              <img
                                src={settings.logoUrl}
                                alt="Logo Base"
                                className="absolute w-full h-full object-contain animate-logo-glitch-base"
                                style={{ filter: previewBaseFilter, zIndex: 1, top: 0, left: 0 }}
                              />
                              <img
                                src={settings.logoUrl}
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
                              <img
                                src={settings.logoUrl}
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
                              <img
                                src={settings.logoUrl}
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
                          <img
                            src={settings.logoUrl}
                            alt="Logo Vorschau"
                            className={`max-h-full max-w-full object-contain ${
                              previewLogoEffect === "pulseGlow"
                                ? "animate-logo-glow-pulse"
                                : previewLogoEffect === "wobble"
                                ? "animate-logo-wobble"
                                : "animate-zoom-in"
                            }`}
                            style={{
                              animationDuration: `${(settings.logoAnimationSeconds ?? 1.8)}s`,
                              filter: previewBaseFilter,
                              opacity: previewOpacity,
                            }}
                          />
                        )
                      ) : (
                        <span className="text-xs text-muted-foreground">Bitte eine Logo-URL eintragen, um eine Vorschau zu sehen.</span>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          </Card>

          {/* Kleines Logo unten rechts */}
          <Card className="p-6 border-border bg-card backdrop-blur-sm">
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <div className="flex-1">
                  <Label className="text-lg font-semibold">Kleines Logo unten rechts</Label>
                  <p className="text-sm text-muted-foreground mt-1">
                    Konfiguriere das kleine Branding-Logo in einer Ecke des Bildschirms.
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={showCornerLogoCard ? "Bereich einklappen" : "Bereich ausklappen"}
                  aria-expanded={showCornerLogoCard}
                  onClick={() => setShowCornerLogoCard((v) => !v)}
                  className="h-8 w-8 inline-flex items-center justify-center rounded-full border border-border bg-background hover:bg-accent transition-colors"
                >
                  {showCornerLogoCard ? <Minus className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                </button>
              </div>
              {showCornerLogoCard && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="cornerLogoUrl" className="text-sm font-medium">
                      Logo-URL (Ecken-Logo)
                    </Label>
                    <Input
                      id="cornerLogoUrl"
                      type="url"
                      placeholder="https://example.com/corner-logo.png"
                      value={settings.cornerLogoUrl ?? ""}
                      onChange={(e) => setSettings({ ...settings, cornerLogoUrl: e.target.value })}
                      className="bg-background border-border"
                    />
                    <p className="text-xs text-muted-foreground">
                      Wenn leer, wird das Standard-Logo verwendet.
                    </p>
                  </div>
                  <div className="pt-1">
                    <label className="flex items-center gap-2 text-sm font-medium">
                      <input
                        type="checkbox"
                        checked={settings.cornerLogoEnabled ?? true}
                        onChange={(e) => setSettings({ ...settings, cornerLogoEnabled: e.target.checked })}
                        className="h-4 w-4"
                      />
                      <span>Kleines Logo anzeigen</span>
                    </label>
                    <p className="text-xs text-muted-foreground mt-1">
                      Schaltet das kleine Logo in der gewählten Ecke ein oder aus.
                    </p>
                  </div>
                  <div className="space-y-2 pt-2">
                    <Label className="text-sm font-medium">Position</Label>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => setSettings({ ...settings, cornerLogoPosition: "top-left" })}
                        className={`px-3 py-2 rounded-md border text-left ${
                          (settings.cornerLogoPosition ?? "bottom-right") === "top-left"
                            ? "border-primary bg-primary/10 shadow-glow"
                            : "border-border bg-background hover:border-primary/50"
                        }`}
                      >
                        Oben links
                      </button>
                      <button
                        type="button"
                        onClick={() => setSettings({ ...settings, cornerLogoPosition: "top-right" })}
                        className={`px-3 py-2 rounded-md border text-left ${
                          (settings.cornerLogoPosition ?? "bottom-right") === "top-right"
                            ? "border-primary bg-primary/10 shadow-glow"
                            : "border-border bg-background hover:border-primary/50"
                        }`}
                      >
                        Oben rechts
                      </button>
                      <button
                        type="button"
                        onClick={() => setSettings({ ...settings, cornerLogoPosition: "bottom-left" })}
                        className={`px-3 py-2 rounded-md border text-left ${
                          (settings.cornerLogoPosition ?? "bottom-right") === "bottom-left"
                            ? "border-primary bg-primary/10 shadow-glow"
                            : "border-border bg-background hover:border-primary/50"
                        }`}
                      >
                        Unten links
                      </button>
                      <button
                        type="button"
                        onClick={() => setSettings({ ...settings, cornerLogoPosition: "bottom-right" })}
                        className={`px-3 py-2 rounded-md border text-left ${
                          (settings.cornerLogoPosition ?? "bottom-right") === "bottom-right"
                            ? "border-primary bg-primary/10 shadow-glow"
                            : "border-border bg-background hover:border-primary/50"
                        }`}
                      >
                        Unten rechts
                      </button>
                    </div>
                  </div>
                  <div className="space-y-2 pt-2">
                    <Label htmlFor="cornerLogoSize" className="text-sm font-medium">
                      Größe: {(settings.cornerLogoSizePercent ?? 100)}%
                    </Label>
                    <Slider
                      id="cornerLogoSize"
                      min={40}
                      max={160}
                      step={5}
                      value={[settings.cornerLogoSizePercent ?? 100]}
                      onValueChange={(v) => setSettings({ ...settings, cornerLogoSizePercent: v[0] })}
                    />
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>Kleiner (40%)</span>
                      <span>Größer (160%)</span>
                    </div>
                  </div>
                </>
              )}
            </div>
          </Card>

          {/* Fenster füllend (kleine Bilder strecken) */}
          <Card className="p-6 border-border bg-card backdrop-blur-sm">
            <div className="space-y-3">
              <div className="flex items-start gap-3">
                <div className="flex-1">
                  <Label className="text-lg font-semibold">Fenster füllend</Label>
                  <p className="text-sm text-muted-foreground">
                    Kleinere Bilder bildschirmfüllend anzeigen (strecken) statt einpassen.
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={showFillWindowCard ? "Bereich einklappen" : "Bereich ausklappen"}
                  aria-expanded={showFillWindowCard}
                  onClick={() => setShowFillWindowCard((v) => !v)}
                  className="h-8 w-8 inline-flex items-center justify-center rounded-full border border-border bg-background hover:bg-accent transition-colors"
                >
                  {showFillWindowCard ? <Minus className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                </button>
              </div>
              {showFillWindowCard && (
                <>
                  <div className="flex items-center gap-3">
                    <input
                      id="fillWindow"
                      type="checkbox"
                      checked={!!settings.fillWindow}
                      onChange={(e) => setSettings({ ...settings, fillWindow: e.target.checked })}
                      className="h-4 w-4"
                    />
                    <Label htmlFor="fillWindow">Aktivieren</Label>
                  </div>
                  <div className="flex items-center gap-3 pt-2">
                    <input
                      id="noUpscale"
                      type="checkbox"
                      checked={!!settings.noUpscale}
                      onChange={(e) => setSettings({ ...settings, noUpscale: e.target.checked })}
                      className="h-4 w-4"
                    />
                    <Label htmlFor="noUpscale">Nicht vergrößern</Label>
                  </div>
                  <div className="flex items-center gap-3 pt-2">
                    <input
                      id="bgBlurFill"
                      type="checkbox"
                      checked={!!settings.bgBlurFill}
                      onChange={(e) => setSettings({ ...settings, bgBlurFill: e.target.checked })}
                      className="h-4 w-4"
                    />
                    <Label htmlFor="bgBlurFill">Hintergrund-Füllung (Blur)</Label>
                  </div>
                  <div className="pt-4 space-y-2">
                    <Label htmlFor="maxUpscale" className="text-sm font-medium">
                      Maximale Vergrößerung: {(settings.maxUpscale ?? 1.8).toFixed(1)}×
                    </Label>
                    <Slider
                      id="maxUpscale"
                      min={1}
                      max={3}
                      step={0.1}
                      value={[settings.maxUpscale ?? 1.8]}
                      onValueChange={(v) => setSettings({ ...settings, maxUpscale: v[0] })}
                    />
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>1.0×</span>
                      <span>3.0×</span>
                    </div>
                  </div>
                </>
              )}
            </div>
          </Card>

          {/* Übergangsdauer */}
          <Card className="p-6 border-border bg-card backdrop-blur-sm">
            <div className="space-y-4">
              <div>
                <Label htmlFor="effectDuration" className="text-lg font-semibold">
                  Übergangsdauer
                </Label>
                <p className="text-sm text-muted-foreground mt-1">
                  Dauer der Animation: {(settings.effectDuration ?? 0.8).toFixed(1)}s
                </p>
              </div>
              <Slider
                id="effectDuration"
                min={0.1}
                max={3}
                step={0.1}
                value={[settings.effectDuration ?? 0.8]}
                onValueChange={(value) => setSettings({ ...settings, effectDuration: value[0] })}
                className="py-4"
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Kurz (0.1s)</span>
                <span>Lang (3.0s)</span>
              </div>
            </div>
          </Card>
        </div>

        {/* Save Button */}
        <Button
          onClick={handleSave}
          className="w-full bg-gradient-primary hover:opacity-90 transition-opacity shadow-elegant h-12 text-lg"
        >
          <Save className="mr-2 h-5 w-5" />
          Einstellungen speichern
        </Button>
      </div>
    </div>
  );
};

export default Settings;
