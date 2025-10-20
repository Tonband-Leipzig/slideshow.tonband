import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Card } from "@/components/ui/card";
import { ArrowLeft, Save } from "lucide-react";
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
}

const Settings = () => {
  const navigate = useNavigate();
  const [settings, setSettings] = useState<SlideshowSettings>({
    imageUrl: "https://www.tonbandleipzig.de/tonband/uploads/2025/Slideshow/",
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
    marqueeItemBase: 90
  });

  useEffect(() => {
    const savedSettings = localStorage.getItem("slideshowSettings");
    if (savedSettings) {
      setSettings(JSON.parse(savedSettings));
    }
  }, []);

  const handleSave = () => {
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

    localStorage.setItem(
      "slideshowSettings",
      JSON.stringify({ ...settings, imageUrl: trimmedUrl })
    );
    toast.success("Einstellungen gespeichert");
    navigate("/");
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
              <div>
                <Label className="text-lg font-semibold">
                  Übergangseffekt
                </Label>
                <p className="text-sm text-muted-foreground mt-1">
                  Wähle den Effekt für den Bildwechsel
                </p>
              </div>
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
            </div>
          </Card>

          {/* Marquee (mehrere Bilder automatisch scrollend) */}
          <Card className="p-6 border-border bg-card backdrop-blur-sm">
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <input
                  id="marqueeEnabled"
                  type="checkbox"
                  checked={!!settings.marqueeEnabled}
                  onChange={(e) => setSettings({ ...settings, marqueeEnabled: e.target.checked })}
                  className="h-4 w-4"
                />
                <Label htmlFor="marqueeEnabled" className="text-lg font-semibold">Marquee Modus (mehrere Bilder)</Label>
              </div>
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
            </div>
          </Card>

          {/* Fenster füllend (kleine Bilder strecken) */}
          <Card className="p-6 border-border bg-card backdrop-blur-sm">
            <div className="space-y-3">
              <Label className="text-lg font-semibold">Fenster füllend</Label>
              <p className="text-sm text-muted-foreground">
                Kleinere Bilder bildschirmfüllend anzeigen (strecken) statt einpassen.
              </p>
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
