# Bank Soal - Panduan Styling Modern 🎨

## Quick Reference untuk Developer

---

## 🎯 Komponen Utama yang Telah Diperbarui

### 1. Header (Gradient Purple-Blue)
```tsx
background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
boxShadow: '0 4px 12px rgba(0,0,0,0.15)'
```

**Visual:**
```
┌─────────────────────────────────────────────┐
│  [← Kembali]  ☽ Bank Soal Ujian Tahfidz    │ ← Gradient Background
│  ✓ Random • ✓ Anti-Curang • [500 ayat]     │ ← Info badges
└─────────────────────────────────────────────┘
```

---

### 2. Action Bar (Compact Buttons)
```tsx
padding: '7px 12px'
borderRadius: 8
transition: 'all .2s'
// Hover: translateY(-1px)
```

**Visual:**
```
┌─────────────────────────────────────────────┐
│ [📘 Panduan] [📋 Standar] [📊 Hasil] [⏱ 00:00] │
└─────────────────────────────────────────────┘
     Gold         Green        Blue      Timer
```

---

### 3. Tab Navigation (Modern Pills)
```tsx
// Active tab:
background: 'linear-gradient(135deg, #C9A84C 0%, #E4C06A 100%)'
borderRadius: '8px 8px 0 0'
boxShadow: '0 -2px 8px rgba(201,168,76,0.3)'

// Inactive tab hover:
background: 'rgba(201,168,76,0.1)'
color: C.goldL
```

**Visual:**
```
┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐
│⚡Generator│ │📚 Bank   │ │🕐 Riwayat│ │＋ Tambah │
└──────────┘ └──────────┘ └──────────┘ └──────────┘
   ACTIVE      Inactive     Inactive     Inactive
  (Gradient)   (Hover OK)   (Hover OK)   (Hover OK)
```

---

### 4. Form Inputs (Enhanced Focus)
```tsx
padding: '10px 14px'
borderRadius: 8
transition: 'all .2s'

// Focus state:
borderColor: C.gold
boxShadow: '0 0 0 3px rgba(201,168,76,0.1)'
```

**Visual:**
```
Normal:
┌─────────────────────────┐
│ Input text here...      │
└─────────────────────────┘

Focus:
┌─────────────────────────┐
│ Input text here...      │ ← Gold border + glow
└─────────────────────────┘
   ╰─ Gold glow effect
```

---

## 🎨 Color Palette Reference

### Primary Colors
```
Gold:      #C9A84C  ████  (Primary actions)
Gold Dark: #7A5C1E  ████  (Borders)
Gold Light:#E4C06A  ████  (Hover states)
```

### Gradient Colors
```
Purple:    #667eea  ████  (Header gradient start)
Purple 2:  #764ba2  ████  (Header gradient end)
```

### Status Colors
```
Success:   #22C55E  ████  (OK/Complete)
Warning:   #F59E0B  ████  (Caution)
Error:     #EF4444  ████  (Error/Delete)
```

### Background Colors
```
BG:        #0B1120  ████  (Page background)
Card:      #131D30  ████  (Card background)
Card B:    #1D2B42  ████  (Card border)
Dark:      #080F1C  ████  (Input background)
```

---

## 🎭 Hover Effects Cheat Sheet

### Buttons
```tsx
// Default state
background: 'rgba(201,168,76,0.15)'
transform: 'translateY(0)'

// Hover state
background: 'rgba(201,168,76,0.25)'
transform: 'translateY(-1px)'
```

### Tabs (Inactive)
```tsx
// Default
background: 'transparent'
color: C.muted

// Hover
background: 'rgba(201,168,76,0.1)'
color: C.goldL
```

### Cards
```tsx
// Optional hover for cards
boxShadow: '0 4px 12px rgba(0,0,0,0.15)'
// On hover:
boxShadow: '0 6px 16px rgba(0,0,0,0.2)'
transform: 'translateY(-2px)'
```

---

## 📐 Spacing Standards

### Padding
```
Small:  7px 12px   (Action buttons)
Medium: 10px 14px  (Inputs)
Large:  12px 20px  (Tabs)
XLarge: 16px 20px  (Cards)
```

### Border Radius
```
Small:  4px   (Badges)
Medium: 6px   (Small elements)
Large:  8px   (Buttons, inputs, tabs)
XLarge: 12px  (Cards, panels)
Round:  999px (Pills, chips)
```

### Gaps
```
Tight:  4px   (Tab spacing)
Small:  8px   (Button groups)
Medium: 10px  (General spacing)
Large:  12px  (Section spacing)
XLarge: 16px  (Major sections)
```

---

## ⚡ Animation Timing

### Transitions
```css
Fast:   .15s  (Micro-interactions)
Normal: .2s   (Standard hover)
Slow:   .3s   (Complex animations)
```

### Keyframes
```css
fadeIn:   .4s ease    (Content appearance)
pulse:    1s infinite (Loading states)
slideIn:  .3s ease    (Slide animations)
```

---

## 🔧 Quick Copy-Paste Snippets

### Modern Button
```tsx
<button
  style={{
    background: 'rgba(201,168,76,0.15)',
    border: `1px solid ${C.gold}40`,
    color: C.gold,
    borderRadius: 8,
    padding: '7px 12px',
    fontSize: 12,
    cursor: 'pointer',
    fontWeight: 600,
    transition: 'all .2s'
  }}
  onMouseOver={(e) => {
    e.currentTarget.style.background = 'rgba(201,168,76,0.25)';
    e.currentTarget.style.transform = 'translateY(-1px)';
  }}
  onMouseOut={(e) => {
    e.currentTarget.style.background = 'rgba(201,168,76,0.15)';
    e.currentTarget.style.transform = 'translateY(0)';
  }}
>
  Button Text
</button>
```

### Modern Card
```tsx
<div style={{
  background: C.card,
  border: `1px solid ${C.cardB}`,
  borderRadius: 12,
  padding: '16px 20px',
  boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
  transition: 'all .3s'
}}>
  Card Content
</div>
```

### Modern Input
```tsx
<input
  style={{
    padding: '10px 14px',
    background: '#080F1C',
    border: `1px solid ${C.cardB}`,
    borderRadius: 8,
    color: C.text,
    fontSize: 13,
    fontFamily: 'inherit',
    outline: 'none',
    width: '100%',
    transition: 'all .2s'
  }}
  placeholder="Enter text..."
/>
```

---

## 📱 Responsive Breakpoints

```tsx
// Mobile
@media (max-width: 768px) {
  // Reduce padding
  padding: '5px 10px'
  // Stack elements
  flexDirection: 'column'
  // Smaller font
  fontSize: 11
}
```

---

## ✅ Best Practices

1. **Always use transitions** untuk smooth interactions
2. **Consistent border-radius** (8px untuk buttons/inputs, 12px untuk cards)
3. **Hover effects** pada semua interactive elements
4. **Focus states** untuk accessibility
5. **Color consistency** dengan Sacred Midnight palette
6. **Spacing consistency** menggunakan standard gaps
7. **Shadow untuk depth** pada elevated elements

---

## 🚫 Don'ts

- ❌ Jangan mix border-radius sizes (stick to 8px/12px)
- ❌ Jangan skip transitions (always .2s minimum)
- ❌ Jangan gunakan colors di luar palette
- ❌ Jangan lupa hover states
- ❌ Jangan gunakan padding yang tidak konsisten

---

## 📚 Resources

- **Color Palette**: Lihat `C` constant di BankSoalPage.tsx
- **Animations**: Lihat `<style>` tag di component return
- **Examples**: Lihat existing buttons dan cards di file

---

**Last Updated**: 2026-05-10
**Version**: v2.0
