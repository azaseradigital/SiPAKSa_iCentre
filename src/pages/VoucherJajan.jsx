import React, { useState, useRef, useId } from "react";
import { useToast } from "@/components/ui/use-toast";

/**
 * VoucherJajan — Clean Edition
 * Voucher Kantin Ponpes IC At-Tauhid
 * Ukuran cetak: 9×6cm (Landscape) / 6×9cm (Portrait), export PNG 300dpi
 */

const CM_TO_PX_300DPI = (cm) => Math.round((cm / 2.54) * 300);

export const VOUCHER_THEMES = {
  emerald: {
    id: "emerald",
    name: "Emerald Classic",
    primary: "#0F4C3A",
    secondary: "#1A6B53",
    accent: "#D4AF37",
    accentLight: "#F5E6A3",
    bgLight: "#FAF8F2",
    textPrimary: "#0F3028",
    textOnDark: "#FFFFFF",
    border: "#B8952A",
  },
  gold: {
    id: "gold",
    name: "Gold Premium",
    primary: "#1C1106",
    secondary: "#3D2B0A",
    accent: "#E8C14A",
    accentLight: "#FDE98A",
    bgLight: "#FFFCF0",
    textPrimary: "#1C1106",
    textOnDark: "#FEF9E7",
    border: "#C9A227",
  },
  navy: {
    id: "navy",
    name: "Royal Navy",
    primary: "#0B2545",
    secondary: "#163C6A",
    accent: "#F0A500",
    accentLight: "#FDE7A0",
    bgLight: "#F2F5FA",
    textPrimary: "#0B1F3A",
    textOnDark: "#FFFFFF",
    border: "#D4920A",
  },
  mint: {
    id: "mint",
    name: "Fresh Mint",
    primary: "#1A5C22",
    secondary: "#2E7D32",
    accent: "#FF8F00",
    accentLight: "#FFE082",
    bgLight: "#F3FAF3",
    textPrimary: "#1A3D1E",
    textOnDark: "#FFFFFF",
    border: "#66BB6A",
  },
};

function formatRupiah(n) {
  const num = Number(n) || 0;
  return "Rp " + num.toLocaleString("id-ID") + ",-";
}

function formatTanggal(iso) {
  if (!iso) return "-";
  const d = new Date(iso.includes("T") ? iso : iso + "T00:00:00");
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" });
}

function BarcodeSVG({ code = "VCH-001", width = 200, height = 32, color = "#000" }) {
  const str = (code + "ICTAUHID").slice(0, 20);
  const bars = [];
  let posX = 0;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    const wBar = (c % 3) + 1;
    const wGap = ((c * 2) % 3) + 1;
    bars.push(<rect key={i} x={posX} y={0} width={wBar} height={height} fill={color} />);
    posX += wBar + wGap;
  }
  return (
    <svg width={width} height={height} viewBox={`0 0 ${Math.max(posX, 120)} ${height}`} preserveAspectRatio="none">
      {bars}
    </svg>
  );
}

// ──────────────────────────────────────────────────
// StampOverlay — Stempel Pengesahan Resmi (Cap Basah)
// ──────────────────────────────────────────────────
function StampOverlay({ cx, cy, label = "SAH", subText = "KANTIN SANTRI", dateStr = "", color = "#C41E3A", opacity = 0.85, sid }) {
  const r = 66; // jari-jari stamp
  // Arc path untuk teks atas: dari kiri ke kanan melewati atas lingkaran
  const topArcR = r - 10;
  const botArcR = r - 12;
  const topArcPath  = `M -${topArcR},0 A ${topArcR},${topArcR},0,0,1,${topArcR},0`;
  const botArcPath  = `M -${botArcR},0 A ${botArcR},${botArcR},0,0,0,${botArcR},0`;

  return (
    <g transform={`translate(${cx},${cy})`} opacity={opacity}>
      <defs>
        <path id={`${sid}_top`} d={topArcPath} />
        <path id={`${sid}_bot`} d={botArcPath} />
      </defs>

      {/* Lingkaran luar */}
      <circle r={r} fill={color} fillOpacity="0.07" stroke={color} strokeWidth="3.5" />
      {/* Ring tengah (putus-putus) */}
      <circle r={r - 9} fill="none" stroke={color} strokeWidth="1.5" strokeDasharray="3 2.5" />
      {/* Lingkaran dalam solid tipis */}
      <circle r={r - 19} fill="none" stroke={color} strokeWidth="1" />

      {/* Teks atas melengkung (mengikuti arc atas) */}
      <text fontSize="8.5" fontWeight="800" fill={color} letterSpacing="2">
        <textPath href={`#${sid}_top`} startOffset="50%" textAnchor="middle">
          PONPES IC AT-TAUHID
        </textPath>
      </text>

      {/* Teks bawah melengkung */}
      <text fontSize="8" fontWeight="700" fill={color} letterSpacing="1.5">
        <textPath href={`#${sid}_bot`} startOffset="50%" textAnchor="middle">
          ✦ {subText} ✦
        </textPath>
      </text>

      {/* Garis separator horizontal */}
      <line x1={-(r-23)} y1="-22" x2={r-23} y2="-22" stroke={color} strokeWidth="1" opacity="0.5" />
      <line x1={-(r-23)} y1="22" x2={r-23} y2="22" stroke={color} strokeWidth="1" opacity="0.5" />

      {/* Bintang dekorasi */}
      <text y="-8" fontSize="9" fill={color} textAnchor="middle" opacity="0.6">✦</text>

      {/* Label utama (SAH / LUNAS / dll) */}
      <text
        y="6"
        fontSize={label.length > 6 ? 18 : 24}
        fontWeight="900"
        fill={color}
        textAnchor="middle"
        letterSpacing={label.length > 6 ? "1" : "3"}
      >
        {label}
      </text>

      {/* Tanggal pengesahan */}
      {dateStr && (
        <text y="20" fontSize="8.5" fontWeight="600" fill={color} textAnchor="middle" opacity="0.9">
          {dateStr}
        </text>
      )}

      {/* Cross-mark kiri kanan (estetika stempel) */}
      <line x1={-(r-2)} y1="0" x2={-(r+6)} y2="0" stroke={color} strokeWidth="2" />
      <line x1={r-2}   y1="0" x2={r+6}   y2="0" stroke={color} strokeWidth="2" />
    </g>
  );
}

// ──────────────────────────────────────────────────
// VoucherCard — CLEAN SPLIT LAYOUT
// Landscape: LEFT panel x:0–420 (light) | RIGHT panel x:420–900 (dark)
// Portrait:  TOP panel y:0–280 (dark) | BODY y:280–900 (light)
// ──────────────────────────────────────────────────
export function VoucherCard({
  nominal = 15000,
  validUntil = "",
  code = "",
  themeKey = "emerald",
  layout = "landscape",
  slogan = "Anak yang disiplin & jujur disayang Allah",
  stampVisible = false,
  stampLabel = "SAH",
  stampColor = "#C41E3A",
  stampOpacity = 0.85,
  stampPos = "kanan-bawah",
  stampDate = "",
}) {
  const rawId = useId();
  const uid = (s) => `${s}-${rawId.replace(/:/g, "_")}`;

  const T = VOUCHER_THEMES[themeKey] || VOUCHER_THEMES.emerald;
  const isLandscape = layout === "landscape";
  const W = isLandscape ? 900 : 600;
  const H = isLandscape ? 600 : 900;

  const nomStr = formatRupiah(nominal);
  // Font size yang auto-scale agar nominal muat dalam 380px lebar
  const nomFS = Math.min(56, Math.max(28, Math.floor(3200 / Math.max(12, nomStr.length))));

  // Landscape constants
  const DIV = 420; // x position of left/right divider

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      width="100%"
      height="100%"
      xmlns="http://www.w3.org/2000/svg"
      style={{ display: "block", fontFamily: "system-ui, 'Segoe UI', Arial, sans-serif" }}
    >
      <defs>
        <clipPath id={uid("clip")}>
          <rect x="0" y="0" width={W} height={H} rx="22" ry="22" />
        </clipPath>
        <linearGradient id={uid("gL")} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={T.accent} stopOpacity="0.18" />
          <stop offset="100%" stopColor={T.accent} stopOpacity="0.04" />
        </linearGradient>
        <linearGradient id={uid("gR")} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={T.secondary} />
          <stop offset="100%" stopColor={T.primary} />
        </linearGradient>
        {/* Pattern dots untuk dekorasi halus */}
        <pattern id={uid("dots")} x="0" y="0" width="18" height="18" patternUnits="userSpaceOnUse">
          <circle cx="3" cy="3" r="1.2" fill={T.textOnDark} fillOpacity="0.08" />
        </pattern>
      </defs>

      <g clipPath={`url(#${uid("clip")})`}>
        {isLandscape ? (
          /* ═══════════════════════════════════
             LANDSCAPE LAYOUT  (900 × 600)
             LEFT  : x 0   – 420  (light/ivory)
             RIGHT : x 420 – 900  (dark/primary)
          ═══════════════════════════════════ */
          <>
            {/* ── Backgrounds ── */}
            <rect x="0"    y="0" width={DIV}     height={H} fill={T.bgLight} />
            <rect x={DIV}  y="0" width={W - DIV} height={H} fill={`url(#${uid("gR")})`} />
            {/* Subtle pattern overlay on right */}
            <rect x={DIV}  y="0" width={W - DIV} height={H} fill={`url(#${uid("dots")})`} />
            {/* Subtle gradient wash on left */}
            <rect x="0"    y="0" width={DIV}     height={H} fill={`url(#${uid("gL")})`} />

            {/* ── Gold Divider ── */}
            <line x1={DIV} y1="0" x2={DIV} y2={H} stroke={T.accent} strokeWidth="3" />

            {/* ─────────────────────────────────
                LEFT PANEL  (x: 24 – 400)
                All text >= 15px
            ───────────────────────────────── */}

            {/* Logo shield emblem */}
            <g transform="translate(24, 16)">
              {/* Shield */}
              <path d="M 0 44 L 0 14 Q 0 0 16 0 L 32 0 Q 48 0 48 14 L 48 44 Q 32 56 16 56 Q 0 56 0 44 Z"
                fill={T.primary} />
              {/* Inner dome */}
              <path d="M 8 44 L 8 22 Q 8 12 16 12 L 32 12 Q 40 12 40 22 L 40 44 Z"
                fill={T.secondary} />
              <circle cx="24" cy="18" r="5" fill={T.accent} />
              {/* Book lines */}
              <line x1="12" y1="32" x2="36" y2="32" stroke={T.accent} strokeWidth="2" strokeLinecap="round" />
              <line x1="12" y1="39" x2="36" y2="39" stroke={T.accent} strokeWidth="2" strokeLinecap="round" />
            </g>

            {/* Institution name */}
            <g transform="translate(80, 16)">
              <text x="0" y="22" fontSize="19" fontWeight="900" fill={T.primary} letterSpacing="0.5">
                ISLAMIC CENTER AT-TAUHID
              </text>
              <text x="0" y="44" fontSize="15" fontWeight="700" fill={T.secondary}>
                Mendidik dengan Al-Qur'an • Generasi Rabbani
              </text>
            </g>

            {/* Gold accent line under header */}
            <line x1="24" y1="74" x2={DIV - 24} y2="74" stroke={T.accent} strokeWidth="1.5" strokeOpacity="0.5" />

            {/* VOUCHER JAJAN title */}
            <text x="24" y="126" fontSize="48" fontWeight="900" fill={T.primary}>
              <tspan>VOUCHER </tspan>
              <tspan fill={T.accent}>JAJAN</tspan>
            </text>

            {/* Accent underline for title */}
            <rect x="24" y="136" width="340" height="4" rx="2" fill={T.accent} />

            {/* Slogan quote box */}
            <g transform="translate(24, 154)">
              <rect x="0" y="0" width="372" height="96" rx="12" fill={T.primary} />
              <text x="14" y="54" fontSize="52" fontWeight="900" fill={T.accent} opacity="0.4">"</text>
              <text
                x="52"
                y="34"
                fontSize={Math.min(16, Math.max(15, Math.floor(4000 / Math.max(26, (slogan || "").length))))}
                fontStyle="italic"
                fontWeight="700"
                fill={T.textOnDark}
              >
                {slogan.length > 60 ? slogan.slice(0, 57) + "…" : slogan}
              </text>
              <text x="52" y="60" fontSize="15" fontWeight="600" fill={T.accentLight} opacity="0.9">
                Kantin Jujur & Disiplin — IC At-Tauhid
              </text>
              {/* Bottom accent bar */}
              <rect x="0" y="86" width="372" height="10" rx="4" fill={T.accent} opacity="0.25" />
            </g>

            {/* ★ SIAP TERTIB badge */}
            <g transform="translate(24, 262)">
              <rect x="0" y="0" width="176" height="38" rx="19" fill={T.bgLight} stroke={T.border} strokeWidth="2" />
              {/* Star icon */}
              <polygon
                points="24,10 26.5,16 33,16 27.8,20 29.8,26.5 24,22.5 18.2,26.5 20.2,20 15,16 21.5,16"
                fill={T.accent}
              />
              <text x="44" y="24" fontSize="15" fontWeight="800" fill={T.primary} letterSpacing="1.5">
                SIAP TERTIB
              </text>
            </g>

            {/* Syarat & Ketentuan */}
            <g transform="translate(24, 310)">
              <rect x="0" y="0" width="372" height="102" rx="10"
                fill={T.primary} fillOpacity="0.05"
                stroke={T.border} strokeWidth="1" strokeOpacity="0.35" />
              <text x="14" y="22" fontSize="15" fontWeight="800" fill={T.primary} opacity="0.9" letterSpacing="0.8">
                SYARAT & KETENTUAN
              </text>
              <line x1="14" y1="30" x2={358} y2="30" stroke={T.accent} strokeWidth="1" opacity="0.4" />
              <text x="14" y="50" fontSize="15" fontWeight="600" fill={T.textPrimary}>
                • Transaksi Kantin IC At-Tauhid
              </text>
              <text x="14" y="70" fontSize="15" fontWeight="600" fill={T.textPrimary}>
                • Tidak dapat diuangkan
              </text>
              <text x="14" y="90" fontSize="15" fontWeight="600" fill={T.textPrimary}>
                • Sah jika terdaftar di sistem
              </text>
            </g>

            {/* Barcode + Kode */}
            <g transform="translate(24, 422)">
              <BarcodeSVG code={code || "VCH-IC2026"} width={320} height={36} color={T.primary} />
            </g>
            <text x="24" y="476" fontSize="15" fontWeight="800" fill={T.primary} letterSpacing="2">
              KODE: {code || "VCH-000000"}
            </text>

            {/* Gift box icon mini + tagline */}
            <g transform="translate(24, 494)">
              <rect x="0" y="0" width="22" height="18" rx="4" fill={T.primary} opacity="0.4" />
              <line x1="11" y1="0" x2="11" y2="18" stroke={T.bgLight} strokeWidth="2" opacity="0.7" />
              <line x1="0" y1="7" x2="22" y2="7" stroke={T.bgLight} strokeWidth="2" opacity="0.7" />
              <text x="30" y="14" fontSize="15" fontWeight="700" fill={T.primary} opacity="0.75" fontStyle="italic">
                Ponpes IC At-Tauhid
              </text>
            </g>

            {/* ─────────────────────────────────
                RIGHT PANEL  (x: DIV+1 – 900)
                All text >= 15px
            ───────────────────────────────── */}
            {/* Decorative arch / dome ornament (faint) */}
            <g transform={`translate(${DIV + 230}, 40)`} opacity="0.06" fill={T.textOnDark}>
              <rect x="-55" y="60" width="110" height="230" />
              <rect x="-30" y="30" width="60" height="80" />
              <circle cx="0" cy="20" r="35" />
              <rect x="-8" y="-40" width="16" height="60" />
            </g>

            {/* "KANTIN PONPES" label header */}
            <text
              x={(DIV + W) / 2} y="28"
              fontSize="15" fontWeight="800"
              fill={T.accentLight} textAnchor="middle"
              letterSpacing="3"
            >
              ✦  KANTIN PONPES  ✦
            </text>
            <text
              x={(DIV + W) / 2} y="54"
              fontSize="19" fontWeight="900"
              fill={T.textOnDark} textAnchor="middle"
              letterSpacing="1.5"
            >
              IC AT-TAUHID
            </text>
            <line x1={DIV + 30} y1="66" x2={W - 30} y2="66" stroke={T.accent} strokeWidth="1.5" opacity="0.5" />

            {/* Nominal box */}
            <g transform={`translate(${DIV + 24}, 76)`}>
              {/* Outer frame */}
              <rect x="0" y="0" width={W - DIV - 48} height={160} rx="14"
                fill={T.bgLight} stroke={T.accent} strokeWidth="3.5" />
              {/* Inner dashed frame */}
              <rect x="8" y="8" width={W - DIV - 64} height={144} rx="9"
                fill="none" stroke={T.border} strokeWidth="1" strokeDasharray="5 4" />
              {/* Label */}
              <text
                x={(W - DIV - 48) / 2} y="38"
                fontSize="15" fontWeight="800"
                fill={T.secondary} textAnchor="middle" letterSpacing="2.5"
              >
                N I L A I   V O U C H E R
              </text>
              <line x1="20" y1="46" x2={W - DIV - 68} y2="46"
                stroke={T.accent} strokeWidth="1" opacity="0.3" />
              {/* Nominal value */}
              <text
                x={(W - DIV - 48) / 2} y={nomFS < 40 ? 118 : 112}
                fontSize={Math.max(44, nomFS + 4)} fontWeight="900"
                fill={T.primary} textAnchor="middle"
              >
                {nomStr}
              </text>
            </g>

            {/* Validity */}
            <g transform={`translate(${DIV + 24}, 248)`}>
              <rect x="0" y="0" width={W - DIV - 48} height="52" rx="10"
                fill={T.secondary} stroke={T.accent} strokeWidth="2" />
              <text
                x={(W - DIV - 48) / 2} y="33"
                fontSize="17" fontWeight="800"
                fill={T.textOnDark} textAnchor="middle"
              >
                Berlaku s.d: <tspan fill={T.accentLight} fontWeight="900">{formatTanggal(validUntil)}</tspan>
              </text>
            </g>

            {/* Info row */}
            <g transform={`translate(${DIV + 24}, 312)`}>
              <rect x="0" y="0" width={W - DIV - 48} height="124" rx="10"
                fill={T.textOnDark} fillOpacity="0.05"
                stroke={T.textOnDark} strokeWidth="1" strokeOpacity="0.15" />
              <text x="16" y="26" fontSize="15" fontWeight="800" fill={T.accentLight} letterSpacing="0.5">
                Mendidik Santri Disiplin & Berakhlak
              </text>
              <line x1="16" y1="34" x2={W - DIV - 64} y2="34" stroke={T.accent} strokeWidth="1" opacity="0.4" />
              <text x="16" y="56" fontSize="15" fontWeight="600" fill={T.textOnDark} opacity="0.9">
                • Ponpes Islamic Center At-Tauhid
              </text>
              <text x="16" y="78" fontSize="15" fontWeight="600" fill={T.textOnDark} opacity="0.9">
                • Kantin Bersih, Jujur & Amanah
              </text>
              <text x="16" y="100" fontSize="15" fontWeight="600" fill={T.textOnDark} opacity="0.9">
                • Membentuk Generasi Rabbani
              </text>
            </g>

            {/* Bottom gold strip on right */}
            <rect x={DIV + 1} y={H - 34} width={W - DIV - 1} height="34" fill={T.accent} opacity="0.2" />
            <text
              x={(DIV + W) / 2} y={H - 11}
              fontSize="15" fontWeight="800"
              fill={T.accentLight} textAnchor="middle" letterSpacing="1.5"
            >
              ⟡ IC AT-TAUHID · KANTIN SANTRI ⟡
            </text>

            {/* Card outer border */}
            <rect x="1" y="1" width={W - 2} height={H - 2} rx="22" ry="22"
              fill="none" stroke={T.border} strokeWidth="2.5" />

            {/* ── STEMPEL PENGESAHAN (Landscape) ── */}
            {stampVisible && (() => {
              const positions = {
                "kiri-atas":   { cx: 320, cy: 128 },
                "kiri-bawah":  { cx: 320, cy: 488 },
                "kanan-atas":  { cx: 655, cy: 145 },
                "kanan-bawah": { cx: 790, cy: 500 },
                "tengah":      { cx: 450, cy: 300 },
              };
              const pos = positions[stampPos] || positions["kanan-bawah"];
              return (
                <StampOverlay
                  cx={pos.cx} cy={pos.cy}
                  label={stampLabel}
                  subText="KANTIN SANTRI"
                  dateStr={stampDate}
                  color={stampColor}
                  opacity={stampOpacity}
                  sid={uid("stamp")}
                />
              );
            })()}
          </>
        ) : (
          /* ═══════════════════════════════════
             PORTRAIT TICKET  (600 × 900)
             TOP : y 0   – 260 (dark)
             BODY: y 260 – 900 (light)
          ═══════════════════════════════════ */
          <>
            {/* Backgrounds */}
            <rect x="0" y="0"   width={W} height={260} fill={`url(#${uid("gR")})`} />
            <rect x="0" y="0"   width={W} height={260} fill={`url(#${uid("dots")})`} />
            <rect x="0" y={260} width={W} height={H - 260} fill={T.bgLight} />

            {/* Gold divider */}
            <line x1="0" y1="260" x2={W} y2="260" stroke={T.accent} strokeWidth="3" />

            {/* Tear notch effect */}
            <circle cx="0"  cy="260" r="14" fill={T.bgLight} />
            <circle cx={W}  cy="260" r="14" fill={T.bgLight} />
            <line x1="18" y1="260" x2={W - 18} y2="260"
              stroke={T.accent} strokeWidth="2" strokeDasharray="8 5" />

            {/* ── TOP PANEL (dark) ── */}
            {/* Dome ornament */}
            <g transform="translate(480, 40)" opacity="0.07" fill={T.textOnDark}>
              <rect x="-30" y="30" width="60" height="80" />
              <circle cx="0" cy="20" r="32" />
              <rect x="-5" y="-30" width="10" height="52" />
            </g>

            {/* Logo + name */}
            <g transform="translate(300, 32)">
              {/* Shield */}
              <path d="M -26 40 L -26 12 Q -26 0 -14 0 L 14 0 Q 26 0 26 12 L 26 40 Q 14 52 0 52 Q -14 52 -26 40 Z"
                fill={T.secondary} stroke={T.accent} strokeWidth="1.5" />
              <circle cx="0" cy="16" r="5" fill={T.accent} />
              <line x1="-12" y1="29" x2="12" y2="29" stroke={T.accent} strokeWidth="2" strokeLinecap="round" />
              <line x1="-12" y1="37" x2="12" y2="37" stroke={T.accent} strokeWidth="2" strokeLinecap="round" />
            </g>
            <text x="300" y="106" fontSize="21" fontWeight="900" fill={T.textOnDark} textAnchor="middle" letterSpacing="1">
              ISLAMIC CENTER AT-TAUHID
            </text>
            <text x="300" y="126" fontSize="12.5" fontWeight="700" fill={T.accentLight} textAnchor="middle">
              Mendidik dengan Al-Qur'an • Generasi Rabbani
            </text>

            {/* VOUCHER JAJAN pill */}
            <rect x="90" y="146" width="420" height="56" rx="28" fill={T.accent} />
            <text x="300" y="183" fontSize="25" fontWeight="900" fill={T.primary} textAnchor="middle" letterSpacing="2">
              VOUCHER JAJAN
            </text>

            <text x="300" y="240" fontSize="12" fontWeight="800" fill={T.accentLight} textAnchor="middle" letterSpacing="3" opacity="0.9">
              ✦   KANTIN PONPES IC AT-TAUHID   ✦
            </text>

            {/* ── BODY (light) ── */}

            {/* Nominal box */}
            <g transform="translate(24, 276)">
              <rect x="0" y="0" width={W - 48} height="176" rx="16"
                fill={T.bgLight} stroke={T.accent} strokeWidth="3.5" />
              <rect x="8" y="8" width={W - 64} height="160" rx="10"
                fill="none" stroke={T.border} strokeWidth="1.2" strokeDasharray="5 4" />
              <text x={(W - 48) / 2} y="42" fontSize="14" fontWeight="800"
                fill={T.secondary} textAnchor="middle" letterSpacing="2.5">
                N I L A I   V O U C H E R
              </text>
              <line x1="24" y1="52" x2={W - 72} y2="52"
                stroke={T.accent} strokeWidth="1" opacity="0.3" />
              <text x={(W - 48) / 2} y={nomFS < 44 ? 134 : 126}
                fontSize={Math.min(nomFS + 12, 68)} fontWeight="900"
                fill={T.primary} textAnchor="middle">
                {nomStr}
              </text>
            </g>

            {/* Slogan */}
            <g transform="translate(24, 468)">
              <rect x="0" y="0" width={W - 48} height="54" rx="10" fill={T.primary} />
              <text
                x={(W - 48) / 2}
                y="33"
                fontSize={Math.min(16, Math.max(15, Math.floor(5200 / Math.max(30, (slogan || "").length))))}
                fontStyle="italic"
                fontWeight="700"
                fill={T.textOnDark}
                textAnchor="middle"
              >
                "{slogan.length > 65 ? slogan.slice(0, 62) + "…" : slogan}"
              </text>
            </g>

            {/* Validity */}
            <g transform="translate(24, 536)">
              <rect x="0" y="0" width={W - 48} height="52" rx="10"
                fill={T.bgLight} stroke={T.border} strokeWidth="2" />
              <text x={(W - 48) / 2} y="33" fontSize="17" fontWeight="800"
                fill={T.textPrimary} textAnchor="middle">
                Berlaku s.d: <tspan fill={T.primary} fontWeight="900">{formatTanggal(validUntil)}</tspan>
              </text>
            </g>

            {/* Syarat & Ketentuan */}
            <g transform="translate(24, 602)">
              <rect x="0" y="0" width={W - 48} height="124" rx="10"
                fill={T.primary} fillOpacity="0.05"
                stroke={T.border} strokeWidth="1" strokeOpacity="0.35" />
              <text x="16" y="24" fontSize="15" fontWeight="800" fill={T.primary} opacity="0.9" letterSpacing="0.8">
                SYARAT & KETENTUAN
              </text>
              <line x1="16" y1="32" x2={W - 64} y2="32" stroke={T.accent} strokeWidth="1" opacity="0.4" />
              <text x="16" y="54" fontSize="15" fontWeight="600" fill={T.textPrimary}>
                • Berlaku untuk transaksi di Kantin IC At-Tauhid
              </text>
              <text x="16" y="76" fontSize="15" fontWeight="600" fill={T.textPrimary}>
                • Tidak dapat ditukarkan dengan uang tunai
              </text>
              <text x="16" y="98" fontSize="15" fontWeight="600" fill={T.textPrimary}>
                • Voucher sah jika terdaftar di sistem
              </text>
            </g>

            {/* Barcode + kode */}
            <g transform="translate(300, 746)">
              <g transform="translate(-160, 0)">
                <BarcodeSVG code={code || "VCH-IC2026"} width={320} height={46} color={T.primary} />
              </g>
              <text x="0" y="68" fontSize="16" fontWeight="800" fill={T.primary}
                textAnchor="middle" letterSpacing="2">
                KODE: {code || "VCH-000000"}
              </text>
            </g>

            {/* Footer */}
            <text x="300" y="872" fontSize="15" fontWeight="700" fill={T.secondary}
              textAnchor="middle" opacity="0.85">
              Ponpes IC At-Tauhid · Kantin Jujur & Amanah
            </text>

            {/* Card border */}
            <rect x="1" y="1" width={W - 2} height={H - 2} rx="22" ry="22"
              fill="none" stroke={T.border} strokeWidth="2.5" />

            {/* ── STEMPEL PENGESAHAN (Portrait) ── */}
            {stampVisible && (() => {
              const positions = {
                "kiri-atas":   { cx: 130, cy: 200 },
                "kiri-bawah":  { cx: 130, cy: 750 },
                "kanan-atas":  { cx: 470, cy: 200 },
                "kanan-bawah": { cx: 470, cy: 750 },
                "tengah":      { cx: 300, cy: 580 },
              };
              const pos = positions[stampPos] || positions["kanan-bawah"];
              return (
                <StampOverlay
                  cx={pos.cx} cy={pos.cy}
                  label={stampLabel}
                  subText="KANTIN SANTRI"
                  dateStr={stampDate}
                  color={stampColor}
                  opacity={stampOpacity}
                  sid={uid("stamp")}
                />
              );
            })()}
          </>
        )}
      </g>
    </svg>
  );
}

// ──────────────────────────────────────────────────
// Panel Admin: Edit + Preview + Export PNG 300DPI
// ──────────────────────────────────────────────────
export default function VoucherJajan({
  defaultNominal = 15000,
  defaultValidUntil = "",
  defaultCode = "",
  defaultTheme = "emerald",
  defaultLayout = "landscape",
}) {
  const [nominal, setNominal]   = useState(defaultNominal);
  const [validUntil, setValidUntil] = useState(defaultValidUntil);
  const [code, setCode]         = useState(defaultCode);
  const [themeKey, setThemeKey] = useState(defaultTheme);
  const [layout, setLayout]     = useState(defaultLayout);
  const [slogan, setSlogan]       = useState("Anak yang disiplin & jujur disayang Allah");
  const [stampVisible, setStampVisible] = useState(false);
  const [stampLabel, setStampLabel]     = useState("SAH");
  const [stampColor, setStampColor]     = useState("#C41E3A");
  const [stampOpacity, setStampOpacity] = useState(0.85);
  const [stampPos, setStampPos]         = useState("kanan-bawah");
  const [stampDate, setStampDate]       = useState("");
  const [exporting, setExporting] = useState(false);
  const svgWrapRef = useRef(null);
  const { toast } = useToast();

  const PRESETS = [2000, 5000, 10000, 15000, 20000, 50000, 100000];
  const isLS    = layout === "landscape";
  const wCm     = isLS ? 9 : 6;
  const hCm     = isLS ? 6 : 9;

  const handleExport = async () => {
    setExporting(true);
    try {
      const svgEl = svgWrapRef.current?.querySelector("svg");
      if (!svgEl) throw new Error("SVG tidak ditemukan");

      const blob = new Blob([new XMLSerializer().serializeToString(svgEl)], {
        type: "image/svg+xml;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);

      const img = new Image();
      img.onerror = () => {
        URL.revokeObjectURL(url);
        setExporting(false);
        toast({ title: 'Gagal mengekspor', description: 'Coba di browser Chrome/Edge terbaru.', variant: 'destructive' });
      };
      img.onload = () => {
        const W = CM_TO_PX_300DPI(wCm);
        const Ht = CM_TO_PX_300DPI(hCm);
        const canvas = document.createElement("canvas");
        canvas.width  = W;
        canvas.height = Ht;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, W, Ht);
        ctx.drawImage(img, 0, 0, W, Ht);
        URL.revokeObjectURL(url);
        canvas.toBlob((pngBlob) => {
          if (!pngBlob) { setExporting(false); return; }
          const dlUrl = URL.createObjectURL(pngBlob);
          const a = document.createElement("a");
          const safeCode = code.replace(/[^a-zA-Z0-9-_]/g, "") || "voucher";
          a.download = `voucher-${themeKey}-${layout}-${nominal}-${safeCode}.png`;
          a.href = dlUrl;
          a.click();
          setTimeout(() => URL.revokeObjectURL(dlUrl), 1200);
          setExporting(false);
        }, "image/png");
      };
      img.src = url;
    } catch (e) {
      console.error(e);
      setExporting(false);
    }
  };

  const S = {
    wrap:      { display:"flex", flexDirection:"column", gap:20, maxWidth:700, margin:"0 auto", padding:24, fontFamily:"system-ui,'Segoe UI',sans-serif", color:"#1E293B" },
    heading:   { margin:0, fontSize:20, fontWeight:800, color:"#0F4C3A" },
    sub:       { margin:"4px 0 0", fontSize:13, color:"#64748B" },
    box:       { background:"#F8FAFC", borderRadius:12, padding:16, border:"1px solid #E2E8F0" },
    boxWhite:  { background:"#FFF", borderRadius:12, padding:18, border:"1px solid #E2E8F0" },
    label:     { fontSize:12, fontWeight:700, color:"#475569", display:"block", marginBottom:6, letterSpacing:"0.5px" },
    input:     { padding:"9px 11px", borderRadius:8, border:"1px solid #CBD5E1", fontSize:14, fontWeight:600, width:"100%", boxSizing:"border-box" },
    grid2:     { display:"grid", gridTemplateColumns:"1fr 1fr", gap:14 },
    flex:      { display:"flex", gap:8, flexWrap:"wrap" },
  };

  const thm = VOUCHER_THEMES[themeKey] || VOUCHER_THEMES.emerald;

  return (
    <div style={S.wrap}>
      {/* Header */}
      <div style={{ borderBottom:"2px solid #E2E8F0", paddingBottom:14 }}>
        <h2 style={S.heading}>🎟️ Desainer Voucher Jajan Kantin</h2>
        <p style={S.sub}>Islamic Center At-Tauhid — Buat, pratinjau, dan unduh PNG siap cetak 300 DPI.</p>
      </div>

      {/* Layout & Tema */}
      <div style={S.box}>
        <span style={{ ...S.label, marginBottom:10 }}>1. ORIENTASI CETAK</span>
        <div style={{ display:"flex", gap:10, marginBottom:16 }}>
          {[
            { val:"landscape", icon:"📄", txt:"Landscape (9 × 6 cm)" },
            { val:"portrait",  icon:"🎟️", txt:"Ticket Portrait (6 × 9 cm)" },
          ].map(({ val, icon, txt }) => (
            <button key={val} type="button" onClick={() => setLayout(val)} style={{
              flex:1, padding:"10px 14px", borderRadius:10, cursor:"pointer",
              border: layout===val ? "2px solid #0F4C3A" : "1px solid #CBD5E1",
              background: layout===val ? "#E6F4F0" : "#FFF",
              color: layout===val ? "#0F4C3A" : "#475569",
              fontWeight:700, fontSize:13,
            }}>
              {icon} {txt}
            </button>
          ))}
        </div>

        <span style={{ ...S.label, marginBottom:10 }}>2. TEMA WARNA</span>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:10 }}>
          {Object.values(VOUCHER_THEMES).map((t) => {
            const active = themeKey === t.id;
            return (
              <button key={t.id} type="button" onClick={() => setThemeKey(t.id)} style={{
                padding:"10px 6px", borderRadius:10, cursor:"pointer",
                border: active ? `2.5px solid ${t.primary}` : "1px solid #CBD5E1",
                background: active ? t.bgLight : "#FFF",
                display:"flex", flexDirection:"column", alignItems:"center", gap:6,
              }}>
                <div style={{ display:"flex", gap:5 }}>
                  <div style={{ width:14, height:14, borderRadius:"50%", background:t.primary }} />
                  <div style={{ width:14, height:14, borderRadius:"50%", background:t.accent }} />
                </div>
                <span style={{ fontSize:11.5, fontWeight: active?800:600, color:t.primary }}>
                  {t.name}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Preview */}
      <div ref={svgWrapRef} style={{
        width:"100%", maxWidth: isLS ? 630 : 400,
        margin:"0 auto",
        aspectRatio:`${wCm}/${hCm}`,
        borderRadius:18, overflow:"hidden",
        boxShadow:"0 10px 36px rgba(15,76,58,0.18)",
        border:`2px solid ${thm.border}`,
        background:"#FFF",
      }}>
        <VoucherCard
          nominal={nominal} validUntil={validUntil} code={code}
          themeKey={themeKey} layout={layout} slogan={slogan}
          stampVisible={stampVisible}
          stampLabel={stampLabel}
          stampColor={stampColor}
          stampOpacity={stampOpacity}
          stampPos={stampPos}
          stampDate={stampDate ? formatTanggal(stampDate) : ""}
        />
      </div>

      {/* Form */}
      <div style={S.boxWhite}>
        {/* Preset */}
        <div style={{ marginBottom:16 }}>
          <span style={S.label}>NOMINAL CEPAT</span>
          <div style={S.flex}>
            {PRESETS.map(v => (
              <button key={v} type="button" onClick={() => setNominal(v)} style={{
                padding:"5px 12px", borderRadius:8, cursor:"pointer",
                border: Number(nominal)===v ? "2px solid #0F4C3A" : "1px solid #CBD5E1",
                background: Number(nominal)===v ? "#0F4C3A" : "#F8FAFC",
                color: Number(nominal)===v ? "#FFF" : "#334155",
                fontWeight:700, fontSize:12.5,
              }}>
                {formatRupiah(v)}
              </button>
            ))}
          </div>
        </div>

        <div style={S.grid2}>
          <div>
            <label style={S.label}>NOMINAL CUSTOM (RP)</label>
            <input type="number" value={nominal} min={0} step={500}
              onChange={e => setNominal(e.target.value)} style={S.input} />
          </div>
          <div>
            <label style={S.label}>BERLAKU SAMPAI</label>
            <input type="date" value={validUntil}
              onChange={e => setValidUntil(e.target.value)} style={S.input} />
          </div>
          <div>
            <label style={S.label}>KODE VOUCHER (OPSIONAL)</label>
            <input type="text" value={code} placeholder="mis. VCH-00891"
              onChange={e => setCode(e.target.value)} style={S.input} />
          </div>
          <div>
            <label style={S.label}>SLOGAN SANTRI</label>
            <input type="text" value={slogan} placeholder="Pesan edukasi..."
              onChange={e => setSlogan(e.target.value)} style={S.input} />
          </div>
        </div>
      </div>

      {/* Stempel Pengesahan */}
      <div style={{
        background: stampVisible ? "#FFF8F8" : "#F8FAFC",
        borderRadius:12, padding:16,
        border: stampVisible ? "2px solid #C41E3A" : "1px solid #E2E8F0",
        transition:"all 0.2s",
      }}>
        {/* Toggle header */}
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom: stampVisible ? 16 : 0 }}>
          <div>
            <span style={{ fontSize:13, fontWeight:800, color: stampVisible ? "#C41E3A" : "#475569" }}>
              🔴 STEMPEL PENGESAHAN
            </span>
            <span style={{ fontSize:12, color:"#94A3B8", marginLeft:8 }}>
              Cap resmi di atas voucher
            </span>
          </div>
          <button
            type="button"
            onClick={() => setStampVisible(v => !v)}
            style={{
              padding:"7px 18px", borderRadius:20, cursor:"pointer",
              border: stampVisible ? "2px solid #C41E3A" : "1px solid #CBD5E1",
              background: stampVisible ? "#C41E3A" : "#FFF",
              color: stampVisible ? "#FFF" : "#475569",
              fontWeight:700, fontSize:13,
            }}
          >
            {stampVisible ? "✓ Aktif" : "Tambahkan"}
          </button>
        </div>

        {stampVisible && (
          <>
            {/* Label Stempel */}
            <div style={{ marginBottom:12 }}>
              <span style={{ fontSize:12, fontWeight:700, color:"#475569", display:"block", marginBottom:6 }}>TEKS UTAMA STEMPEL</span>
              <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
                {["SAH","LUNAS","DIPAKAI","VOID","VALID"].map(lbl => (
                  <button key={lbl} type="button" onClick={() => setStampLabel(lbl)} style={{
                    padding:"6px 14px", borderRadius:8, cursor:"pointer", fontWeight:800, fontSize:13,
                    border: stampLabel===lbl ? "2px solid #C41E3A" : "1px solid #CBD5E1",
                    background: stampLabel===lbl ? "#C41E3A" : "#FFF",
                    color: stampLabel===lbl ? "#FFF" : "#475569",
                  }}>{lbl}</button>
                ))}
              </div>
              <input
                type="text" value={stampLabel} maxLength={12}
                onChange={e => setStampLabel(e.target.value.toUpperCase())}
                placeholder="Kustom teks..."
                style={{ marginTop:8, padding:"8px 10px", borderRadius:8, border:"1px solid #CBD5E1", fontSize:13, fontWeight:700, width:"100%", boxSizing:"border-box" }}
              />
            </div>

            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12, marginBottom:12 }}>
              {/* Warna stempel */}
              <div>
                <span style={{ fontSize:12, fontWeight:700, color:"#475569", display:"block", marginBottom:6 }}>WARNA STEMPEL</span>
                <div style={{ display:"flex", gap:8 }}>
                  {[
                    { color:"#C41E3A", name:"Merah" },
                    { color:"#1565C0", name:"Biru" },
                    { color:"#1B5E20", name:"Hijau" },
                    { color:"#4A148C", name:"Ungu" },
                  ].map(({ color, name }) => (
                    <button key={color} type="button" title={name}
                      onClick={() => setStampColor(color)}
                      style={{
                        width:28, height:28, borderRadius:"50%", cursor:"pointer",
                        background:color,
                        border: stampColor===color ? "3px solid #1E293B" : "2px solid #E2E8F0",
                        boxShadow: stampColor===color ? "0 0 0 2px #FFF, 0 0 0 4px "+color : "none",
                      }}
                    />
                  ))}
                  <input type="color" value={stampColor} onChange={e=>setStampColor(e.target.value)}
                    title="Pilih warna lain"
                    style={{ width:28, height:28, borderRadius:"50%", border:"none", cursor:"pointer", padding:0 }} />
                </div>
              </div>

              {/* Tanggal stempel */}
              <div>
                <span style={{ fontSize:12, fontWeight:700, color:"#475569", display:"block", marginBottom:6 }}>TANGGAL PENGESAHAN</span>
                <input type="date" value={stampDate} onChange={e=>setStampDate(e.target.value)}
                  style={{ padding:"8px 10px", borderRadius:8, border:"1px solid #CBD5E1", fontSize:13, fontWeight:600, width:"100%", boxSizing:"border-box" }} />
              </div>
            </div>

            {/* Slider Opacity / Transparansi Stempel */}
            <div style={{ marginBottom:14, background:"#FFF", padding:12, borderRadius:8, border:"1px solid #E2E8F0" }}>
              <div style={{ display:"flex", justifyContent:"space-between", marginBottom:6 }}>
                <span style={{ fontSize:12, fontWeight:700, color:"#475569" }}>TRANSPARANSI / OPACITY STEMPEL</span>
                <span style={{ fontSize:13, fontWeight:800, color:"#C41E3A" }}>{Math.round(stampOpacity * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.10"
                max="1.00"
                step="0.05"
                value={stampOpacity}
                onChange={e => setStampOpacity(parseFloat(e.target.value))}
                style={{ width:"100%", accentColor: stampColor || "#C41E3A", cursor:"pointer" }}
              />
            </div>

            {/* Posisi stempel */}
            <div>
              <span style={{ fontSize:12, fontWeight:700, color:"#475569", display:"block", marginBottom:6 }}>POSISI STEMPEL</span>
              <div style={{ display:"grid", gridTemplateColumns:"repeat(5,1fr)", gap:8 }}>
                {[
                  { val:"kiri-atas",   icon:"↖", txt:"Kiri Atas" },
                  { val:"kiri-bawah",  icon:"↙", txt:"Kiri Bawah" },
                  { val:"tengah",      icon:"⊕", txt:"Tengah" },
                  { val:"kanan-atas",  icon:"↗", txt:"Kanan Atas" },
                  { val:"kanan-bawah", icon:"↘", txt:"Kanan Bawah" },
                ].map(({ val, icon, txt }) => (
                  <button key={val} type="button" onClick={() => setStampPos(val)} style={{
                    padding:"8px 4px", borderRadius:8, cursor:"pointer",
                    border: stampPos===val ? "2px solid #C41E3A" : "1px solid #CBD5E1",
                    background: stampPos===val ? "#FFF0F0" : "#FFF",
                    color: stampPos===val ? "#C41E3A" : "#475569",
                    fontWeight:700, fontSize:12, display:"flex", flexDirection:"column",
                    alignItems:"center", gap:2,
                  }}>
                    <span style={{ fontSize:16 }}>{icon}</span>
                    <span>{txt}</span>
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Export */}
      <button type="button" onClick={handleExport} disabled={exporting} style={{
        background: exporting ? "#94A3B8" : "#0F4C3A",
        color:"#FFF", border:"none", borderRadius:12,
        padding:"15px 24px", fontSize:15, fontWeight:800,
        cursor: exporting ? "not-allowed" : "pointer",
        boxShadow: exporting ? "none" : "0 4px 18px rgba(15,76,58,0.30)",
        display:"flex", alignItems:"center", justifyContent:"center", gap:10,
      }}>
        <span>📥</span>
        <span>
          {exporting
            ? "Sedang mengekspor PNG…"
            : `Download PNG Siap Cetak (${wCm} × ${hCm} cm, 300 DPI)`}
        </span>
      </button>
    </div>
  );
}
