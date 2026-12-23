"use client";

import { useActionState, useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { Badge, Button, Card, Field, Input, Select, Textarea } from "@/components/ui";
import { FormMessage, submitKeepingValues } from "@/components/client";
import type { FormState } from "@/features/form-state";
import { resolveFontSize } from "@/lib/certificates/fit";
import {
  defaultTemplateConfig,
  FIELD_LABELS,
  FIELD_TYPES,
  FONT_FAMILIES,
  PREVIEW_NAMES,
  type FieldType,
  type TemplateConfig,
  type TextField,
} from "@/lib/certificates/template-config";
import { EDITOR_FONT_CLASSES, EDITOR_FONT_CSS } from "./editor-fonts";

const QR_ID = "__qr";

const SAMPLE_VALUES: Record<Exclude<FieldType, "participantName">, string> = {
  eventName: "Hack Day 2026",
  eventDate: "October 24, 2026",
  certificateId: "CERT-HKD-2026-000921",
  organization: "Zeppelin Labs",
  dayLabel: "Day 2 of 3 · October 25, 2026",
  attendanceSummary: "Attended 3 of 3 days",
};

interface Props {
  action: (prev: FormState | null, fd: FormData) => Promise<FormState>;
  mode: "create" | "edit";
  initial?: {
    name: string;
    description: string;
    imageUrl: string;
    width: number;
    height: number;
    configuration: TemplateConfig;
  };
}

type Drag =
  | { kind: "move" | "resize"; id: string; startX: number; startY: number; orig: { x: number; y: number; w: number; h: number } }
  | null;

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export function TemplateEditor({ action, mode, initial }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const [imageUrl, setImageUrl] = useState<string | null>(initial?.imageUrl ?? null);
  const [dims, setDims] = useState<{ width: number; height: number } | null>(
    initial ? { width: initial.width, height: initial.height } : null,
  );
  const [config, setConfig] = useState<TemplateConfig | null>(initial?.configuration ?? null);
  const [selected, setSelected] = useState<string>("participantName");
  const [previewName, setPreviewName] = useState<string>(PREVIEW_NAMES[1]);
  const [customName, setCustomName] = useState("");
  const [fileError, setFileError] = useState<string | null>(null);
  const [fontsReady, setFontsReady] = useState(0);

  const stageRef = useRef<HTMLDivElement>(null);
  const [stageWidth, setStageWidth] = useState(0);
  const dragRef = useRef<Drag>(null);
  const objectUrlRef = useRef<string | null>(null);

  useEffect(() => () => {
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
  }, []);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setStageWidth(el.clientWidth));
    ro.observe(el);
    setStageWidth(el.clientWidth);
    return () => ro.disconnect();
  }, [imageUrl]);

  // Make sure the bundled web fonts are loaded before measuring text for auto-fit.
  useEffect(() => {
    let alive = true;
    const loads: Promise<unknown>[] = [];
    for (const family of FONT_FAMILIES) {
      for (const weight of [400, 700]) {
        for (const style of ["normal", "italic"]) {
          loads.push(document.fonts.load(`${style} ${weight} 32px ${EDITOR_FONT_CSS[family]}`).catch(() => undefined));
        }
      }
    }
    Promise.all(loads).then(() => alive && setFontsReady((n) => n + 1));
    return () => {
      alive = false;
    };
  }, []);

  const scale = dims && stageWidth ? stageWidth / dims.width : 0;

  const onFile = useCallback((file: File | undefined) => {
    setFileError(null);
    if (!file) return;
    if (!/\.(png|jpe?g)$/i.test(file.name) || !/^image\/(png|jpeg)$/.test(file.type)) {
      setFileError("Choose a PNG or JPG image.");
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setFileError("The image is too large (maximum 4 MB).");
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = url;
      setImageUrl(url);
      setDims({ width: img.naturalWidth, height: img.naturalHeight });
      // A different background resets geometry (it is stored relative to the original image size).
      setConfig((prev) =>
        mode === "edit" && prev && dims && dims.width === img.naturalWidth && dims.height === img.naturalHeight
          ? prev
          : defaultTemplateConfig(img.naturalWidth, img.naturalHeight),
      );
      setSelected("participantName");
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setFileError("The image could not be read.");
    };
    img.src = url;
  }, [mode, dims]);

  const updateField = (id: string, patch: Partial<TextField>) =>
    setConfig((c) => (c ? { ...c, fields: c.fields.map((f) => (f.id === id ? { ...f, ...patch } : f)) } : c));

  const field = config?.fields.find((f) => f.id === selected) ?? null;

  // ───────── Drag & resize (pointer events, geometry kept in original-image pixels) ─────────
  function startDrag(e: ReactPointerEvent, kind: "move" | "resize", id: string) {
    if (!config || !scale) return;
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setSelected(id);
    const orig =
      id === QR_ID
        ? { x: config.qr.x, y: config.qr.y, w: config.qr.size, h: config.qr.size }
        : (() => {
            const f = config.fields.find((x) => x.id === id)!;
            return { x: f.x, y: f.y, w: f.width, h: f.height };
          })();
    dragRef.current = { kind, id, startX: e.clientX, startY: e.clientY, orig };
  }

  function onPointerMove(e: ReactPointerEvent) {
    const d = dragRef.current;
    if (!d || !dims || !scale) return;
    const dx = (e.clientX - d.startX) / scale;
    const dy = (e.clientY - d.startY) / scale;
    if (d.id === QR_ID) {
      if (d.kind === "move") {
        setConfig((c) => c && { ...c, qr: { ...c.qr, x: Math.round(clamp(d.orig.x + dx, 0, dims.width - c.qr.size)), y: Math.round(clamp(d.orig.y + dy, 0, dims.height - c.qr.size)) } });
      } else {
        setConfig((c) => {
          if (!c) return c;
          const size = Math.round(clamp(d.orig.w + Math.max(dx, dy), 40, Math.min(dims.width - c.qr.x, dims.height - c.qr.y)));
          return { ...c, qr: { ...c.qr, size } };
        });
      }
      return;
    }
    if (d.kind === "move") {
      setConfig((c) => c && {
        ...c,
        fields: c.fields.map((f) =>
          f.id === d.id
            ? { ...f, x: Math.round(clamp(d.orig.x + dx, 0, dims.width - f.width)), y: Math.round(clamp(d.orig.y + dy, 0, dims.height - f.height)) }
            : f,
        ),
      });
    } else {
      setConfig((c) => c && {
        ...c,
        fields: c.fields.map((f) =>
          f.id === d.id
            ? { ...f, width: Math.round(clamp(d.orig.w + dx, 20, dims.width - f.x)), height: Math.round(clamp(d.orig.h + dy, 12, dims.height - f.y)) }
            : f,
        ),
      });
    }
  }

  function endDrag() {
    dragRef.current = null;
  }

  // Keyboard alternative to dragging: arrow keys move the focused box 1 px (10 px with Shift).
  function onStageKey(e: ReactKeyboardEvent, id: string) {
    if (!config || !dims) return;
    const step = e.shiftKey ? 10 : 1;
    const moves: Record<string, [number, number] | undefined> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const delta = moves[e.key];
    if (!delta) return;
    e.preventDefault();
    const [dx, dy] = delta;
    if (id === QR_ID) {
      const q = config.qr;
      setConfig({ ...config, qr: { ...q, x: clamp(q.x + dx, 0, dims.width - q.size), y: clamp(q.y + dy, 0, dims.height - q.size) } });
      return;
    }
    const f = config.fields.find((x) => x.id === id);
    if (f) updateField(id, { x: clamp(f.x + dx, 0, dims.width - f.width), y: clamp(f.y + dy, 0, dims.height - f.height) });
  }

  // ───────── Text measurement for live auto-fit preview ─────────
  const measureCtx = useMemo(() => (typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d")), []);

  function fittedSize(f: TextField, text: string): number {
    if (!measureCtx) return f.fontSize;
    const weight = f.fontWeight >= 600 ? 700 : 400;
    return resolveFontSize(text, f, (t, size) => {
      measureCtx.font = `${f.fontStyle} ${weight} ${size}px ${EDITOR_FONT_CSS[f.fontFamily]}`;
      return measureCtx.measureText(t).width;
    });
  }

  const textFor = (f: TextField) => (f.type === "participantName" ? (customName.trim() || previewName) : SAMPLE_VALUES[f.type]);

  const unusedTypes = config ? FIELD_TYPES.filter((t) => !config.fields.some((f) => f.type === t)) : [];

  function addField(type: FieldType) {
    if (!config || !dims) return;
    const base = config.fields.find((f) => f.type === "participantName") ?? config.fields[0];
    const h = Math.round(dims.height * 0.06);
    const next: TextField = {
      ...base,
      id: type,
      type,
      y: Math.min(dims.height - h, base.y + base.height + 20),
      height: h,
      fontSize: Math.round(h * 0.5),
      fontWeight: 400,
      minFontSize: Math.max(8, Math.round(h * 0.25)),
      maxFontSize: Math.round(h * 0.7),
    };
    setConfig({ ...config, fields: [...config.fields, next] });
    setSelected(type);
  }

  function removeField(id: string) {
    if (!config) return;
    setConfig({ ...config, fields: config.fields.filter((f) => f.id !== id) });
    setSelected("participantName");
  }

  const num = (v: string, fallback: number) => (Number.isFinite(Number(v)) && v !== "" ? Number(v) : fallback);

  return (
    // Kept values matter here: a reset would clear the chosen background file while its preview stays on screen.
    <form onSubmit={submitKeepingValues(formAction)} className={`${EDITOR_FONT_CLASSES} space-y-6`} data-fonts={fontsReady}>
      <FormMessage state={state} />
      <div className="grid gap-5 lg:grid-cols-2">
        <Field label="Template name" htmlFor="name">
          <Input id="name" name="name" defaultValue={initial?.name} required maxLength={120} />
        </Field>
        <Field label="Description" htmlFor="description">
          <Textarea id="description" name="description" rows={1} defaultValue={initial?.description} maxLength={500} />
        </Field>
      </div>

      <Field
        label={mode === "create" ? "Certificate background" : "Replace background (optional)"}
        htmlFor="image"
        hint="PNG or JPG, at least 600 px on each side, up to 4 MB. Positions are stored against the original image size."
        error={fileError ?? undefined}
      >
        <Input
          id="image"
          name="image"
          type="file"
          accept="image/png,image/jpeg"
          required={mode === "create"}
          className="max-w-md py-1.5"
          onChange={(e) => onFile(e.target.files?.[0])}
        />
      </Field>

      <input type="hidden" name="configuration" value={config ? JSON.stringify(config) : ""} />

      {imageUrl && dims && config ? (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
          <div>
            <div className="mb-3 flex flex-wrap items-center gap-2" role="group" aria-label="Preview name">
              <span className="text-sm font-medium">Preview:</span>
              {PREVIEW_NAMES.map((n) => (
                <Button
                  key={n}
                  type="button"
                  variant={previewName === n && !customName ? "primary" : "secondary"}
                  aria-pressed={previewName === n && !customName}
                  className="min-h-8 px-3 text-xs"
                  onClick={() => {
                    setPreviewName(n);
                    setCustomName("");
                  }}
                >
                  {n}
                </Button>
              ))}
              <Input
                aria-label="Custom preview name"
                placeholder="Type a name"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                className="max-w-44"
                maxLength={80}
              />
            </div>

            <div
              ref={stageRef}
              className="relative w-full touch-none overflow-hidden rounded border border-line bg-surface select-none"
              style={{ aspectRatio: `${dims.width} / ${dims.height}` }}
              onPointerMove={onPointerMove}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imageUrl} alt="Certificate background" className="absolute inset-0 size-full" draggable={false} />
              {scale > 0 &&
                config.fields.map((f) => {
                  const text = textFor(f);
                  const size = fittedSize(f, text) * scale;
                  const active = f.id === selected;
                  return (
                    <div
                      key={f.id}
                      role="button"
                      tabIndex={0}
                      aria-label={`${FIELD_LABELS[f.type]} field. Use arrow keys to move.`}
                      onPointerDown={(e) => startDrag(e, "move", f.id)}
                      onKeyDown={(e) => onStageKey(e, f.id)}
                      onFocus={() => setSelected(f.id)}
                      className={`absolute flex cursor-move overflow-hidden ${active ? "outline-2 outline-dashed outline-brand" : "outline outline-1 outline-dashed outline-gray-400"}`}
                      style={{
                        left: f.x * scale,
                        top: f.y * scale,
                        width: f.width * scale,
                        height: f.height * scale,
                        alignItems: f.verticalAlign === "top" ? "flex-start" : f.verticalAlign === "bottom" ? "flex-end" : "center",
                        justifyContent: f.horizontalAlign === "left" ? "flex-start" : f.horizontalAlign === "right" ? "flex-end" : "center",
                      }}
                    >
                      <span
                        style={{
                          fontFamily: EDITOR_FONT_CSS[f.fontFamily],
                          fontSize: size,
                          fontWeight: f.fontWeight >= 600 ? 700 : 400,
                          fontStyle: f.fontStyle,
                          color: f.color,
                          letterSpacing: f.letterSpacing * scale,
                          lineHeight: 1.2,
                          whiteSpace: "nowrap",
                        }}
                      >
                        {text}
                      </span>
                      {active && (
                        <span
                          onPointerDown={(e) => startDrag(e, "resize", f.id)}
                          aria-hidden
                          className="absolute right-0 bottom-0 size-3 cursor-nwse-resize bg-brand"
                        />
                      )}
                    </div>
                  );
                })}
              {scale > 0 && config.qr.enabled && (
                <div
                  role="button"
                  tabIndex={0}
                  aria-label="Verification QR code position. Use arrow keys to move."
                  onPointerDown={(e) => startDrag(e, "move", QR_ID)}
                  onKeyDown={(e) => onStageKey(e, QR_ID)}
                  onFocus={() => setSelected(QR_ID)}
                  className={`absolute grid cursor-move place-items-center bg-white text-[10px] font-semibold text-ink ${selected === QR_ID ? "outline-2 outline-dashed outline-brand" : "outline outline-1 outline-dashed outline-gray-400"}`}
                  style={{ left: config.qr.x * scale, top: config.qr.y * scale, width: config.qr.size * scale, height: config.qr.size * scale }}
                >
                  QR
                  {selected === QR_ID && (
                    <span onPointerDown={(e) => startDrag(e, "resize", QR_ID)} aria-hidden className="absolute right-0 bottom-0 size-3 cursor-nwse-resize bg-brand" />
                  )}
                </div>
              )}
            </div>
            <p className="mt-2 text-xs text-muted">
              Image {dims.width} × {dims.height} px. Drag a field to move it and use the corner handle to resize, or focus a
              field and use the arrow keys (hold Shift for bigger steps). Long names
              shrink to fit within the minimum and maximum font size.
            </p>
          </div>

          <Card className="h-fit space-y-4 p-4">
            <div className="flex flex-wrap items-center gap-2">
              {config.fields.map((f) => (
                <Button
                  key={f.id}
                  type="button"
                  variant={selected === f.id ? "primary" : "secondary"}
                  aria-pressed={selected === f.id}
                  className="min-h-8 px-3 text-xs"
                  onClick={() => setSelected(f.id)}
                >
                  {FIELD_LABELS[f.type]}
                </Button>
              ))}
              <Button
                type="button"
                variant={selected === QR_ID ? "primary" : "secondary"}
                aria-pressed={selected === QR_ID}
                className="min-h-8 px-3 text-xs"
                onClick={() => setSelected(QR_ID)}
              >
                QR code
              </Button>
            </div>

            {selected === QR_ID ? (
              <div className="space-y-3">
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="size-4 accent-brand"
                    checked={config.qr.enabled}
                    onChange={(e) => setConfig({ ...config, qr: { ...config.qr, enabled: e.target.checked } })}
                  />
                  Print a verification QR code
                </label>
                <p className="text-xs text-muted">The QR code links to the public verification page for each certificate.</p>
                <div className="grid grid-cols-3 gap-2">
                  <Field label="X" htmlFor="qr-x">
                    <Input id="qr-x" type="number" value={config.qr.x} onChange={(e) => setConfig({ ...config, qr: { ...config.qr, x: clamp(num(e.target.value, 0), 0, dims.width - config.qr.size) } })} />
                  </Field>
                  <Field label="Y" htmlFor="qr-y">
                    <Input id="qr-y" type="number" value={config.qr.y} onChange={(e) => setConfig({ ...config, qr: { ...config.qr, y: clamp(num(e.target.value, 0), 0, dims.height - config.qr.size) } })} />
                  </Field>
                  <Field label="Size" htmlFor="qr-size">
                    <Input id="qr-size" type="number" value={config.qr.size} onChange={(e) => setConfig({ ...config, qr: { ...config.qr, size: clamp(num(e.target.value, 40), 40, Math.min(dims.width - config.qr.x, dims.height - config.qr.y)) } })} />
                  </Field>
                </div>
              </div>
            ) : field ? (
              <FieldControls
                field={field}
                dims={dims}
                onChange={(patch) => updateField(field.id, patch)}
                onRemove={field.type === "participantName" ? undefined : () => removeField(field.id)}
                num={num}
              />
            ) : null}

            {unusedTypes.length > 0 && (
              <div className="border-t border-line pt-3">
                <label htmlFor="add-field" className="mb-1.5 block text-sm font-medium">Add a field</label>
                <Select id="add-field" value="" onChange={(e) => e.target.value && addField(e.target.value as FieldType)}>
                  <option value="">Choose a field…</option>
                  {unusedTypes.map((t) => (
                    <option key={t} value={t}>{FIELD_LABELS[t]}</option>
                  ))}
                </Select>
              </div>
            )}
          </Card>
        </div>
      ) : (
        <div className="rounded-lg border border-dashed border-line px-6 py-12 text-center text-sm text-muted">
          Choose a background image to start positioning fields.
        </div>
      )}

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending || !config}>
          {pending ? "Saving…" : mode === "create" ? "Create template" : "Save template"}
        </Button>
        {config && <Badge tone="brand">{config.fields.length} field{config.fields.length === 1 ? "" : "s"}</Badge>}
      </div>
    </form>
  );
}

function FieldControls({
  field,
  dims,
  onChange,
  onRemove,
  num,
}: {
  field: TextField;
  dims: { width: number; height: number };
  onChange: (patch: Partial<TextField>) => void;
  onRemove?: () => void;
  num: (v: string, fallback: number) => number;
}) {
  const id = (s: string) => `f-${field.id}-${s}`;
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">{FIELD_LABELS[field.type]}</h3>
        {onRemove && (
          <Button type="button" variant="ghost" className="min-h-8 px-2 text-xs" onClick={onRemove}>
            Remove
          </Button>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Field label="X" htmlFor={id("x")}>
          <Input id={id("x")} type="number" value={field.x} onChange={(e) => onChange({ x: clamp(num(e.target.value, 0), 0, dims.width - field.width) })} />
        </Field>
        <Field label="Y" htmlFor={id("y")}>
          <Input id={id("y")} type="number" value={field.y} onChange={(e) => onChange({ y: clamp(num(e.target.value, 0), 0, dims.height - field.height) })} />
        </Field>
        <Field label="Width" htmlFor={id("w")}>
          <Input id={id("w")} type="number" value={field.width} onChange={(e) => onChange({ width: clamp(num(e.target.value, 20), 20, dims.width - field.x) })} />
        </Field>
        <Field label="Height" htmlFor={id("h")}>
          <Input id={id("h")} type="number" value={field.height} onChange={(e) => onChange({ height: clamp(num(e.target.value, 12), 12, dims.height - field.y) })} />
        </Field>
      </div>
      <Field label="Font" htmlFor={id("font")}>
        <Select id={id("font")} value={field.fontFamily} onChange={(e) => onChange({ fontFamily: e.target.value as TextField["fontFamily"] })}>
          {FONT_FAMILIES.map((f) => (
            <option key={f} value={f}>{f}</option>
          ))}
        </Select>
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Size (px)" htmlFor={id("size")}>
          <Input id={id("size")} type="number" min={4} value={field.fontSize} onChange={(e) => onChange({ fontSize: clamp(num(e.target.value, 12), 4, 1000) })} />
        </Field>
        <Field label="Weight" htmlFor={id("weight")}>
          <Select id={id("weight")} value={field.fontWeight >= 600 ? 700 : 400} onChange={(e) => onChange({ fontWeight: Number(e.target.value) })}>
            <option value={400}>Regular</option>
            <option value={700}>Bold</option>
          </Select>
        </Field>
        <Field label="Letter spacing" htmlFor={id("ls")}>
          <Input id={id("ls")} type="number" value={field.letterSpacing} onChange={(e) => onChange({ letterSpacing: clamp(num(e.target.value, 0), -20, 100) })} />
        </Field>
        <Field label="Colour" htmlFor={id("color")}>
          <Input id={id("color")} type="color" value={field.color} onChange={(e) => onChange({ color: e.target.value })} className="p-1" />
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="size-4 accent-brand" checked={field.fontStyle === "italic"} onChange={(e) => onChange({ fontStyle: e.target.checked ? "italic" : "normal" })} />
        Italic
      </label>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Horizontal" htmlFor={id("ha")}>
          <Select id={id("ha")} value={field.horizontalAlign} onChange={(e) => onChange({ horizontalAlign: e.target.value as TextField["horizontalAlign"] })}>
            <option value="left">Left</option>
            <option value="center">Center</option>
            <option value="right">Right</option>
          </Select>
        </Field>
        <Field label="Vertical" htmlFor={id("va")}>
          <Select id={id("va")} value={field.verticalAlign} onChange={(e) => onChange({ verticalAlign: e.target.value as TextField["verticalAlign"] })}>
            <option value="top">Top</option>
            <option value="center">Center</option>
            <option value="bottom">Bottom</option>
          </Select>
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="size-4 accent-brand" checked={field.autoFit} onChange={(e) => onChange({ autoFit: e.target.checked })} />
        Auto-fit text to the box
      </label>
      {field.autoFit && (
        <div className="grid grid-cols-2 gap-2">
          <Field label="Min size" htmlFor={id("min")}>
            <Input id={id("min")} type="number" value={field.minFontSize} onChange={(e) => onChange({ minFontSize: clamp(num(e.target.value, 8), 4, field.maxFontSize) })} />
          </Field>
          <Field label="Max size" htmlFor={id("max")}>
            <Input id={id("max")} type="number" value={field.maxFontSize} onChange={(e) => onChange({ maxFontSize: clamp(num(e.target.value, 72), field.minFontSize, 1000) })} />
          </Field>
        </div>
      )}
    </div>
  );
}
