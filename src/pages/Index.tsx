import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CoquetteCard } from "@/components/photobooth/CoquetteCard";
import { Bow, BowDivider } from "@/components/decorations/Bow";
import { FloatingHearts, HeartConfetti } from "@/components/decorations/Hearts";
import { Sparkles } from "@/components/decorations/Sparkles";

const FILTERS = [
  { key: "none", label: "None", css: "", icon: "✨" },
  { key: "grayscale", label: "B&W", css: "grayscale(100%)", icon: "🖤" },
  { key: "sepia", label: "Vintage", css: "sepia(100%)", icon: "🤎" },
  { key: "invert", label: "Invert", css: "invert(100%)", icon: "🔮" },
  { key: "contrast", label: "Pop", css: "contrast(150%)", icon: "💫" },
];

const SOLID_BACKGROUNDS = [
  { key: "transparent", label: "Clear", value: "transparent", icon: "🫧" },
  { key: "cream", label: "Cream", value: "#FFF8F5", icon: "🍦" },
  { key: "blush", label: "Blush", value: "#FFE4E6", icon: "🌸" },
  { key: "lavender", label: "Lavender", value: "#F3E8FF", icon: "💜" },
  { key: "mint", label: "Mint", value: "#ECFDF5", icon: "🌿" },
];

const DEFAULT_STRIP = { width: 600, photoWidth: 520, photoHeight: 360, gap: 24, border: 36, bg: "#FFF8F5" };

const FRAME_FILES = ["frame1.png", "frame2.png", "frame3.png", "frame4.png"];
const PROP_FILES = ["sunglasses.png", "hat.png", "mustache.png", "heart.png", "bow.png"];

function useUserMedia(constraints: MediaStreamConstraints) {
  const [stream, setStream] = useState<MediaStream | null>(null);
  useEffect(() => {
    let active = true;
    navigator.mediaDevices
      .getUserMedia(constraints)
      .then((s) => {
        if (active) setStream(s);
      })
      .catch(() => setStream(null));
    return () => {
      active = false;
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, []);
  return stream;
}

function useRaf() {
  const rafRef = useRef(0);
  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);
  return rafRef;
}

interface CustomFrame {
  id: string;
  name: string;
  dataUrl: string;
}

interface CustomProp {
  id: string;
  name: string;
  dataUrl: string;
}

interface Prop {
  id: string;
  src: string;
  x: number;
  y: number;
  scale: number;
  rotation: number;
  isCustom: boolean;
}

export default function Index() {
  const [filterKey, setFilterKey] = useState("none");
  const [backgroundType, setBackgroundType] = useState("solid");
  const [solidBg, setSolidBg] = useState("cream");
  const [bgImage, setBgImage] = useState<string | null>(null);
  const [isShooting, setIsShooting] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [photos, setPhotos] = useState<string[]>([]);
  const [stripUrl, setStripUrl] = useState<string | null>(null);

  const [selectedFrame, setSelectedFrame] = useState<string | null>(null);
  const [frameImage, setFrameImage] = useState<HTMLImageElement | null>(null);
  const [frameType, setFrameType] = useState("prebuilt");
  const [customFrames, setCustomFrames] = useState<CustomFrame[]>(() => {
    const saved = localStorage.getItem("photobooth-custom-frames");
    return saved ? JSON.parse(saved) : [];
  });
  const [customProps, setCustomProps] = useState<CustomProp[]>(() => {
    const saved = localStorage.getItem("photobooth-custom-props");
    return saved ? JSON.parse(saved) : [];
  });
  const [showFrameEditor, setShowFrameEditor] = useState(false);
  const [frameEditorSettings, setFrameEditorSettings] = useState({
    borderColor: "#E8B4B8",
    borderWidth: 30,
    borderRadius: 20,
    style: "solid",
    cornerDeco: true,
    topText: "",
    bottomText: "",
  });
  const [propsList, setPropsList] = useState<Prop[]>([]);
  const [activePropId, setActivePropId] = useState<string | null>(null);
  const [showPropsPanel, setShowPropsPanel] = useState(false);
  const [propsImages, setPropsImages] = useState<Record<string, HTMLImageElement>>({});

  const draggingRef = useRef<{ id: string; startX: number; startY: number; origX: number; origY: number } | null>(null);
  const [showConfetti, setShowConfetti] = useState(false);

  const stream = useUserMedia({
    video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
    audio: false,
  });
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRaf();

  const filterCss = useMemo(() => FILTERS.find((f) => f.key === filterKey)?.css ?? "", [filterKey]);

  useEffect(() => {
    if (!selectedFrame) {
      setFrameImage(null);
      return;
    }

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => setFrameImage(img);

    if (frameType === "prebuilt") {
      img.src = `/frames/${selectedFrame}`;
    } else if (frameType === "uploaded" || frameType === "custom") {
      const customFrame = customFrames.find((f) => f.id === selectedFrame);
      if (customFrame) {
        img.src = customFrame.dataUrl;
      }
    }
  }, [selectedFrame, frameType, customFrames]);

  useEffect(() => {
    PROP_FILES.forEach((filename) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        setPropsImages((prev) => ({ ...prev, [filename]: img }));
      };
      img.src = `/props/${filename}`;
    });

    customProps.forEach((prop) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        setPropsImages((prev) => ({ ...prev, [prop.id]: img }));
      };
      img.src = prop.dataUrl;
    });
  }, [customProps]);

  useEffect(() => {
    if (videoRef.current && stream) {
      const v = videoRef.current;
      v.srcObject = stream;
      const onLoaded = () => {
        v.play().catch(() => {});
      };
      v.onloadedmetadata = onLoaded;
      v.play().catch(() => {});
    }
  }, [stream]);

  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const bgImg = new Image();
    if (bgImage) bgImg.src = bgImage;

    const render = () => {
      canvas.width = 1000;
      canvas.height = 600;

      if (backgroundType === "solid") {
        const color = SOLID_BACKGROUNDS.find((b) => b.key === solidBg)?.value || "transparent";
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        if (color !== "transparent") {
          ctx.fillStyle = color;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
      } else if (backgroundType === "image" && bgImg.complete) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const scaleBg = Math.max(canvas.width / bgImg.width, canvas.height / bgImg.height);
        const wbg = bgImg.width * scaleBg;
        const hbg = bgImg.height * scaleBg;
        ctx.drawImage(bgImg, (canvas.width - wbg) / 2, (canvas.height - hbg) / 2, wbg, hbg);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }

      if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
        ctx.save();
        ctx.filter = filterCss;
        const scaleVid = Math.max(canvas.width / video.videoWidth, canvas.height / video.videoHeight);
        const wv = video.videoWidth * scaleVid;
        const hv = video.videoHeight * scaleVid;
        ctx.drawImage(video, (canvas.width - wv) / 2, (canvas.height - hv) / 2, wv, hv);
        ctx.restore();
      }

      propsList.forEach((prop) => {
        let img = propsImages[prop.src];
        if (prop.isCustom && !img) {
          const customProp = customProps.find((p) => p.id === prop.src);
          if (customProp) {
            img = propsImages[customProp.id];
          }
        }
        if (img && img.complete && img.width > 0 && img.height > 0) {
          ctx.save();
          ctx.translate(prop.x ?? canvas.width / 2, prop.y ?? canvas.height / 2);
          ctx.rotate(((prop.rotation ?? 0) * Math.PI) / 180);
          ctx.scale(prop.scale ?? 1, prop.scale ?? 1);
          ctx.drawImage(img, -img.width / 2, -img.height / 2);
          ctx.restore();
        }
      });

      if (frameImage && frameImage.complete) {
        ctx.drawImage(frameImage, 0, 0, canvas.width, canvas.height);
      }

      rafRef.current = requestAnimationFrame(render);
    };
    render();
    return () => cancelAnimationFrame(rafRef.current);
  }, [filterCss, backgroundType, solidBg, bgImage, propsList, frameImage, propsImages, customProps]);

  const onBgUpload = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setBgImage(reader.result as string);
    reader.readAsDataURL(file);
    setBackgroundType("image");
  }, []);

  const handleMouseDown = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const cx = ((e.clientX - rect.left) / rect.width) * canvas.width;
      const cy = ((e.clientY - rect.top) / rect.height) * canvas.height;

      let picked: Prop | null = null;
      let minDist = Infinity;
      propsList.forEach((p) => {
        const dx = (p.x ?? canvas.width / 2) - cx;
        const dy = (p.y ?? canvas.height / 2) - cy;
        const dist = Math.hypot(dx, dy);
        if (dist < minDist && dist < 150) {
          picked = p;
          minDist = dist;
        }
      });
      if (picked) {
        setActivePropId(picked.id);
        draggingRef.current = {
          id: picked.id,
          startX: cx,
          startY: cy,
          origX: picked.x ?? canvas.width / 2,
          origY: picked.y ?? canvas.height / 2,
        };
      }

      const onMove = (ev: MouseEvent) => {
        if (!draggingRef.current) return;
        const r = canvas.getBoundingClientRect();
        const mx = ((ev.clientX - r.left) / r.width) * canvas.width;
        const my = ((ev.clientY - r.top) / r.height) * canvas.height;
        const dmx = mx - draggingRef.current.startX;
        const dmy = my - draggingRef.current.startY;
        setPropsList((list) =>
          list.map((p) =>
            p.id === draggingRef.current!.id
              ? { ...p, x: draggingRef.current!.origX + dmx, y: draggingRef.current!.origY + dmy }
              : p
          )
        );
      };
      const onUp = () => {
        draggingRef.current = null;
        window.removeEventListener("mousemove", onMove);
        window.removeEventListener("mouseup", onUp);
      };
      window.addEventListener("mousemove", onMove);
      window.addEventListener("mouseup", onUp);
    },
    [propsList]
  );

  const handleWheel = useCallback(
    (e: React.WheelEvent<HTMLCanvasElement>) => {
      e.preventDefault();
      if (!activePropId) return;
      if (e.ctrlKey || e.metaKey) {
        const delta = e.deltaY > 0 ? -5 : 5;
        setPropsList((list) =>
          list.map((p) => (p.id === activePropId ? { ...p, rotation: ((p.rotation ?? 0) + delta) % 360 } : p))
        );
      } else {
        const delta = e.deltaY > 0 ? -0.05 : 0.05;
        setPropsList((list) =>
          list.map((p) =>
            p.id === activePropId ? { ...p, scale: Math.min(3, Math.max(0.3, (p.scale ?? 1) + delta)) } : p
          )
        );
      }
    },
    [activePropId]
  );

  const addProp = useCallback(
    (src: string, isCustom = false) => {
      const canvas = canvasRef.current;
      const id = Math.random().toString(36).slice(2);
      setPropsList((list) => [
        ...list,
        {
          id,
          src,
          x: canvas ? canvas.width / 2 : 500,
          y: canvas ? canvas.height / 2 : 300,
          scale: 1,
          rotation: 0,
          isCustom,
        },
      ]);
      setActivePropId(id);
      if (isCustom) {
        const customProp = customProps.find((p) => p.id === src);
        if (customProp) {
          const img = new Image();
          img.crossOrigin = "anonymous";
          img.onload = () => {
            setPropsImages((prev) => ({ ...prev, [src]: img }));
          };
          img.src = customProp.dataUrl;
        }
      }
    },
    [customProps]
  );

  const handleFrameUpload = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const id = Math.random().toString(36).slice(2);
        const name = file.name.replace(/\.[^/.]+$/, "");
        const newFrame = { id, name, dataUrl: reader.result as string };
        const updated = [...customFrames, newFrame];
        setCustomFrames(updated);
        localStorage.setItem("photobooth-custom-frames", JSON.stringify(updated));
        setSelectedFrame(id);
        setFrameType("uploaded");
        e.target.value = "";
      };
      reader.readAsDataURL(file);
    },
    [customFrames]
  );

  const generateCustomFrame = useCallback(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1000;
    canvas.height = 600;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { borderColor, borderWidth, style, cornerDeco, topText, bottomText } = frameEditorSettings;

    ctx.strokeStyle = borderColor;
    ctx.lineWidth = borderWidth;

    if (style === "dashed") {
      ctx.setLineDash([20, 10]);
    } else if (style === "double") {
      ctx.lineWidth = borderWidth / 2;
      ctx.strokeRect(borderWidth / 2, borderWidth / 2, canvas.width - borderWidth, canvas.height - borderWidth);
      ctx.strokeRect(
        borderWidth * 1.5,
        borderWidth * 1.5,
        canvas.width - borderWidth * 3,
        canvas.height - borderWidth * 3
      );
      ctx.setLineDash([]);
    } else {
      ctx.setLineDash([]);
    }

    if (style !== "double") {
      ctx.strokeRect(borderWidth / 2, borderWidth / 2, canvas.width - borderWidth, canvas.height - borderWidth);
    }

    if (cornerDeco) {
      ctx.fillStyle = borderColor;
      const radius = 15;
      ctx.beginPath();
      ctx.arc(radius, radius, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(canvas.width - radius, radius, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(radius, canvas.height - radius, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(canvas.width - radius, canvas.height - radius, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    if (topText || bottomText) {
      ctx.fillStyle = borderColor;
      ctx.font = `bold ${borderWidth}px Quicksand, Arial`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      if (topText) {
        ctx.fillText(topText, canvas.width / 2, borderWidth / 2 + 20);
      }
      if (bottomText) {
        ctx.fillText(bottomText, canvas.width / 2, canvas.height - borderWidth / 2 - 20);
      }
    }

    const dataUrl = canvas.toDataURL("image/png");
    const id = Math.random().toString(36).slice(2);
    const name = `Custom Frame ${customFrames.length + 1}`;
    const newFrame = { id, name, dataUrl };
    const updated = [...customFrames, newFrame];
    setCustomFrames(updated);
    localStorage.setItem("photobooth-custom-frames", JSON.stringify(updated));
    setSelectedFrame(id);
    setFrameType("custom");
    setShowFrameEditor(false);
  }, [frameEditorSettings, customFrames]);

  const handlePropUpload = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const id = Math.random().toString(36).slice(2);
        const name = file.name.replace(/\.[^/.]+$/, "");
        const newProp = { id, name, dataUrl: reader.result as string };
        const updated = [...customProps, newProp];
        setCustomProps(updated);
        localStorage.setItem("photobooth-custom-props", JSON.stringify(updated));

        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
          setPropsImages((prev) => ({ ...prev, [id]: img }));
          setTimeout(() => {
            const canvas = canvasRef.current;
            const propId = Math.random().toString(36).slice(2);
            setPropsList((list) => [
              ...list,
              {
                id: propId,
                src: id,
                x: canvas ? canvas.width / 2 : 500,
                y: canvas ? canvas.height / 2 : 300,
                scale: 1,
                rotation: 0,
                isCustom: true,
              },
            ]);
            setActivePropId(propId);
          }, 100);
        };
        img.src = reader.result as string;

        e.target.value = "";
      };
      reader.readAsDataURL(file);
    },
    [customProps]
  );

  const removeProp = useCallback(
    (id: string) => {
      setPropsList((list) => list.filter((p) => p.id !== id));
      if (activePropId === id) setActivePropId(null);
    },
    [activePropId]
  );

  const clearProps = useCallback(() => {
    setPropsList([]);
    setActivePropId(null);
  }, []);

  const takePhoto = useCallback(async () => {
    if (isShooting) return;
    setIsShooting(true);
    const takeOne = () =>
      new Promise<string>((resolve) => {
        setCountdown(3);
        let n = 3;
        const iv = setInterval(() => {
          n -= 1;
          setCountdown(n);
          if (n <= 0) {
            clearInterval(iv);
            const url = canvasRef.current!.toDataURL("image/png");
            resolve(url);
          }
        }, 1000);
      });
    const snaps: string[] = [];
    for (let i = 0; i < 3; i++) {
      const url = await takeOne();
      snaps.push(url);
      await new Promise((r) => setTimeout(r, 350));
    }
    setPhotos(snaps);
    setShowConfetti(true);
    setTimeout(() => setShowConfetti(false), 1200);
    setIsShooting(false);
  }, [isShooting]);

  const composeAndMaybeDownload = useCallback(
    (shouldDownload: boolean) => {
      if (photos.length !== 3) return;
      const cfg = DEFAULT_STRIP;
      const stripHeight = cfg.border * 2 + cfg.photoHeight * 3 + cfg.gap * 2;
      const out = document.createElement("canvas");
      out.width = cfg.width;
      out.height = stripHeight;
      const ctx = out.getContext("2d");
      if (!ctx) return;
      ctx.fillStyle = cfg.bg;
      ctx.fillRect(0, 0, out.width, out.height);

      let loaded = 0;
      photos.forEach((url, idx) => {
        const img = new Image();
        img.src = url;
        img.onload = () => {
          const x = (out.width - cfg.photoWidth) / 2;
          const y = cfg.border + idx * (cfg.photoHeight + cfg.gap);
          ctx.drawImage(img, x, y, cfg.photoWidth, cfg.photoHeight);
          loaded += 1;
          if (loaded === 3) {
            const data = out.toDataURL("image/png");
            setStripUrl(data);
            if (shouldDownload) {
              const a = document.createElement("a");
              a.href = data;
              a.download = "photobooth-strip.png";
              a.click();
            }
          }
        };
      });
    },
    [photos]
  );

  const downloadStrip = useCallback(() => composeAndMaybeDownload(true), [composeAndMaybeDownload]);

  useEffect(() => {
    if (photos.length === 3) composeAndMaybeDownload(false);
  }, [photos, composeAndMaybeDownload]);

  return (
    <div className="min-h-screen bg-background heart-pattern">
      <FloatingHearts count={6} />

      {/* Header */}
      <header className="max-w-6xl mx-auto px-4 py-6 relative">
        <div className="flex items-center justify-center gap-3">
          <Sparkles />
          <h1 className="text-2xl sm:text-3xl font-dancing text-foreground">
            PhotoBooth
          </h1>
          <Bow size="md" />
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 pb-20">
        {/* Frames Section */}
        <CoquetteCard className="mb-6" withBow>
          <h2 className="font-dancing text-xl text-center mb-4 text-foreground">
            Choose Your Frame 🖼️
          </h2>

          {/* Pre-built Frames */}
          <div className="mb-4">
            <div className="flex flex-wrap gap-3 justify-center">
              <button
                onClick={() => {
                  setSelectedFrame(null);
                  setFrameType("prebuilt");
                }}
                className={`coquette-chip ${!selectedFrame ? "coquette-chip-active" : ""}`}
              >
                ✨ None
              </button>
              {FRAME_FILES.map((frame) => (
                <button
                  key={frame}
                  onClick={() => {
                    setSelectedFrame(frame);
                    setFrameType("prebuilt");
                  }}
                  className={`relative overflow-hidden rounded-xl border-2 transition-all duration-200 hover:scale-105 ${
                    selectedFrame === frame && frameType === "prebuilt"
                      ? "border-primary shadow-md"
                      : "border-primary/20 hover:border-primary/40"
                  }`}
                >
                  <img src={`/frames/${frame}`} alt={frame} className="w-20 h-12 object-contain bg-card" />
                </button>
              ))}
            </div>
          </div>

          <BowDivider />

          {/* Custom Frame Options */}
          <div className="flex flex-wrap gap-3 justify-center">
            <label className="coquette-chip cursor-pointer hover:scale-105 transition-transform">
              <input type="file" accept="image/*" onChange={handleFrameUpload} className="hidden" />
              📁 Upload
            </label>
            <button onClick={() => setShowFrameEditor(true)} className="coquette-chip hover:scale-105 transition-transform">
              ✨ Create
            </button>
          </div>

          {/* Custom Frames List */}
          {customFrames.length > 0 && (
            <div className="mt-4">
              <div className="flex flex-wrap gap-3 justify-center">
                {customFrames.map((frame) => (
                  <button
                    key={frame.id}
                    onClick={() => {
                      setSelectedFrame(frame.id);
                      setFrameType(frame.name.startsWith("Custom Frame") ? "custom" : "uploaded");
                    }}
                    className={`relative overflow-hidden rounded-xl border-2 transition-all duration-200 hover:scale-105 ${
                      selectedFrame === frame.id && (frameType === "custom" || frameType === "uploaded")
                        ? "border-primary shadow-md"
                        : "border-primary/20 hover:border-primary/40"
                    }`}
                  >
                    <img src={frame.dataUrl} alt={frame.name} className="w-20 h-12 object-contain bg-card" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </CoquetteCard>

        {/* Frame Editor Modal */}
        {showFrameEditor && (
          <div className="fixed inset-0 bg-foreground/20 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <CoquetteCard className="max-w-2xl w-full max-h-[90vh] overflow-y-auto" withBow>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-dancing text-foreground">Create Frame ✨</h3>
                <button onClick={() => setShowFrameEditor(false)} className="text-muted-foreground hover:text-foreground text-xl">
                  ✕
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm mb-2 text-foreground">Color</label>
                  <input
                    type="color"
                    value={frameEditorSettings.borderColor}
                    onChange={(e) => setFrameEditorSettings({ ...frameEditorSettings, borderColor: e.target.value })}
                    className="w-full h-10 rounded-lg cursor-pointer"
                  />
                </div>

                <div>
                  <label className="block text-sm mb-2 text-foreground">Width: {frameEditorSettings.borderWidth}px</label>
                  <input
                    type="range"
                    min="10"
                    max="60"
                    value={frameEditorSettings.borderWidth}
                    onChange={(e) =>
                      setFrameEditorSettings({
                        ...frameEditorSettings,
                        borderWidth: parseInt(e.target.value),
                      })
                    }
                    className="w-full accent-primary"
                  />
                </div>

                <div>
                  <label className="block text-sm mb-2 text-foreground">Style</label>
                  <div className="flex gap-2">
                    {["solid", "dashed", "double"].map((style) => (
                      <button
                        key={style}
                        onClick={() => setFrameEditorSettings({ ...frameEditorSettings, style })}
                        className={`coquette-chip capitalize ${frameEditorSettings.style === style ? "coquette-chip-active" : ""}`}
                      >
                        {style}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={frameEditorSettings.cornerDeco}
                      onChange={(e) =>
                        setFrameEditorSettings({
                          ...frameEditorSettings,
                          cornerDeco: e.target.checked,
                        })
                      }
                      className="rounded accent-primary"
                    />
                    <span className="text-sm text-foreground">Corner Decorations ✨</span>
                  </label>
                </div>

                <div>
                  <label className="block text-sm mb-2 text-foreground">Top Text</label>
                  <input
                    type="text"
                    value={frameEditorSettings.topText}
                    onChange={(e) => setFrameEditorSettings({ ...frameEditorSettings, topText: e.target.value })}
                    placeholder="e.g., PhotoBooth"
                    className="w-full px-4 py-2 rounded-full bg-card border-2 border-primary/20 focus:border-primary focus:outline-none text-foreground"
                  />
                </div>

                <div>
                  <label className="block text-sm mb-2 text-foreground">Bottom Text</label>
                  <input
                    type="text"
                    value={frameEditorSettings.bottomText}
                    onChange={(e) =>
                      setFrameEditorSettings({
                        ...frameEditorSettings,
                        bottomText: e.target.value,
                      })
                    }
                    placeholder="e.g., 2024"
                    className="w-full px-4 py-2 rounded-full bg-card border-2 border-primary/20 focus:border-primary focus:outline-none text-foreground"
                  />
                </div>
              </div>

              <div className="flex gap-3 mt-6">
                <button onClick={generateCustomFrame} className="coquette-btn flex-1">
                  Create 🎀
                </button>
                <button onClick={() => setShowFrameEditor(false)} className="coquette-btn-secondary">
                  Cancel
                </button>
              </div>
            </CoquetteCard>
          </div>
        )}

        <div className="grid gap-6 md:grid-cols-5">
          {/* Webcam Preview */}
          <section className="md:col-span-3">
            <CoquetteCard>
              <div className="relative rounded-2xl overflow-hidden aspect-[5/3] bg-card border-2 border-primary/20">
                <video ref={videoRef} autoPlay playsInline muted className="hidden" />
                <canvas
                  ref={canvasRef}
                  className="w-full h-full cursor-grab active:cursor-grabbing"
                  onMouseDown={handleMouseDown}
                  onWheel={handleWheel}
                />
                <HeartConfetti active={showConfetti} />
                {!stream && (
                  <div className="absolute inset-0 grid place-items-center text-center p-6">
                    <div className="bg-card/90 backdrop-blur-sm p-6 rounded-2xl border-2 border-primary/30">
                      <div className="text-lg font-medium mb-2 text-foreground">📷 Camera needed</div>
                      <div className="text-sm text-muted-foreground">Please allow camera access</div>
                    </div>
                  </div>
                )}
                {countdown > 0 && (
                  <div className="absolute inset-0 grid place-items-center">
                    <div className="w-32 h-32 rounded-full bg-primary/80 backdrop-blur-sm border-4 border-card grid place-items-center text-5xl font-dancing text-primary-foreground shadow-lg">
                      {countdown}
                    </div>
                  </div>
                )}
              </div>

              {/* Controls */}
              <div className="mt-5 flex flex-wrap gap-3 justify-center">
                <button onClick={takePhoto} disabled={isShooting} className="coquette-btn disabled:opacity-50">
                  {isShooting ? "📸 Shooting..." : "📷 Take Photos"}
                </button>
                <button
                  onClick={() => {
                    setPhotos([]);
                    setStripUrl(null);
                  }}
                  className="coquette-btn-secondary"
                >
                  🔄 Reset
                </button>
                <button
                  onClick={downloadStrip}
                  disabled={photos.length !== 3}
                  className="coquette-btn disabled:opacity-50"
                >
                  💾 Download
                </button>
                <button onClick={() => setShowPropsPanel(!showPropsPanel)} className="coquette-btn-secondary">
                  {showPropsPanel ? "🎭 Hide Props" : "🎭 Props"}
                </button>
              </div>
            </CoquetteCard>
          </section>

          {/* Side Panel */}
          <aside className="md:col-span-2 grid gap-6 content-start">
            {/* Props Panel */}
            {showPropsPanel && (
              <CoquetteCard>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="font-dancing text-lg text-foreground">Props & Stickers 🎭</h2>
                  {propsList.length > 0 && (
                    <button onClick={clearProps} className="text-xs px-3 py-1 rounded-full bg-secondary text-secondary-foreground">
                      Clear
                    </button>
                  )}
                </div>

                <label className="block w-full px-4 py-2 rounded-full border-2 border-dashed border-primary/30 cursor-pointer hover:border-primary/50 text-center text-sm text-muted-foreground mb-3 transition-colors">
                  <input type="file" accept="image/*" onChange={handlePropUpload} className="hidden" />
                  📁 Upload Prop
                </label>

                <div className="grid grid-cols-3 gap-2">
                  {PROP_FILES.map((propFile) => (
                    <button
                      key={propFile}
                      onClick={() => addProp(propFile, false)}
                      className="aspect-square rounded-xl border-2 border-primary/20 hover:border-primary/50 bg-card p-2 transition-all hover:scale-105"
                    >
                      <img src={`/props/${propFile}`} alt={propFile} className="w-full h-full object-contain" />
                    </button>
                  ))}
                </div>

                {customProps.length > 0 && (
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    {customProps.map((prop) => (
                      <button
                        key={prop.id}
                        onClick={() => addProp(prop.id, true)}
                        className="aspect-square rounded-xl border-2 border-primary/20 hover:border-primary/50 bg-card p-2 transition-all hover:scale-105"
                      >
                        <img src={prop.dataUrl} alt={prop.name} className="w-full h-full object-contain" />
                      </button>
                    ))}
                  </div>
                )}

                {propsList.length > 0 && (
                  <div className="mt-3 space-y-2">
                    {propsList.map((prop) => (
                      <div key={prop.id} className="flex items-center gap-2 p-2 rounded-xl bg-secondary/50">
                        <span className="text-xs flex-1 truncate text-foreground">{prop.src}</span>
                        <button onClick={() => removeProp(prop.id)} className="text-destructive hover:text-destructive/80 text-xs">
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </CoquetteCard>
            )}

            {/* Filters */}
            <CoquetteCard>
              <h2 className="font-dancing text-lg mb-3 text-foreground">Filters ✨</h2>
              <div className="flex flex-wrap gap-2">
                {FILTERS.map((f) => (
                  <button
                    key={f.key}
                    onClick={() => setFilterKey(f.key)}
                    className={`coquette-chip ${filterKey === f.key ? "coquette-chip-active" : ""}`}
                  >
                    {f.icon} {f.label}
                  </button>
                ))}
              </div>
            </CoquetteCard>

            {/* Background */}
            <CoquetteCard>
              <h2 className="font-dancing text-lg mb-3 text-foreground">Background 🎨</h2>
              <div className="flex gap-2 mb-3">
                <button
                  onClick={() => setBackgroundType("solid")}
                  className={`coquette-chip ${backgroundType === "solid" ? "coquette-chip-active" : ""}`}
                >
                  🎨 Color
                </button>
                <button
                  onClick={() => setBackgroundType("image")}
                  className={`coquette-chip ${backgroundType === "image" ? "coquette-chip-active" : ""}`}
                >
                  🖼️ Image
                </button>
              </div>
              {backgroundType === "solid" ? (
                <div className="flex flex-wrap gap-2">
                  {SOLID_BACKGROUNDS.map((b) => (
                    <button
                      key={b.key}
                      onClick={() => setSolidBg(b.key)}
                      className={`coquette-chip ${solidBg === b.key ? "coquette-chip-active" : ""}`}
                    >
                      {b.icon} {b.label}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="flex items-center gap-3">
                  <label className="flex-1">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={onBgUpload}
                      className="block w-full text-sm file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-medium file:bg-primary file:text-primary-foreground hover:file:bg-primary/90 file:cursor-pointer"
                    />
                  </label>
                  {bgImage && (
                    <button onClick={() => setBgImage(null)} className="coquette-btn-secondary text-sm">
                      Clear
                    </button>
                  )}
                </div>
              )}
            </CoquetteCard>
          </aside>
        </div>

        {/* Photo Strip Preview */}
        <CoquetteCard className="mt-6" withBow withHearts>
          <h2 className="font-dancing text-xl text-center mb-4 text-foreground">
            Your Memories 💕
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="grid gap-3">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="aspect-[5/3] bg-card rounded-xl overflow-hidden border-2 border-primary/20"
                >
                  {photos[i] ? (
                    <img src={photos[i]} alt={`Photo ${i + 1}`} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full grid place-items-center text-muted-foreground">
                      <span className="text-2xl">♡</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
            <div className="rounded-xl overflow-hidden border-2 border-primary/20 bg-card min-h-[300px] grid place-items-center">
              {stripUrl ? (
                <img src={stripUrl} alt="Strip preview" className="w-full h-full object-contain" />
              ) : (
                <div className="text-muted-foreground text-sm p-6 text-center">
                  <span className="text-3xl block mb-2">📸</span>
                  Take 3 photos to see your strip
                </div>
              )}
            </div>
          </div>
        </CoquetteCard>
      </main>
    </div>
  );
}
