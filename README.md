# LiveZero

**Start from zero. Stay live.** Learn Instrumentation & Control by doing, with interactive labs, animations and real engineering calculations.

## Run it

Requires **Node.js 22+** (on Linux Mint: install with `nvm`, or from NodeSource).

```bash
npm install
npm run dev        # http://localhost:4321  (live reload)
npm test           # engineering calculations test suite
npm run build      # static site → dist/
npm run preview    # serve the built site
npx astro check    # type-check everything
```

## Tech stack

| Layer | Tool |
| --- | --- |
| Site framework | Astro 7 (static output) |
| Interactive labs | React 19 + TypeScript |
| Lessons | MDX (Markdown + components) |
| Styling | Tailwind CSS 4 + Typography plugin |
| Fonts | IBM Plex Sans / Mono (self-hosted, has an Arabic family for later) |
| Tests | Vitest |

## Project structure

```
src/
├── engine/                 ← pure engineering math, NO UI. Every function is tested.
│   ├── signals/            4–20 mA scaling, NAMUR NE 43, loop budget, cable
│   ├── drawings/           ISA-5.1 tag decoding
│   ├── pressure/           units, references, manifold, calibration, switches, seals
│   ├── temperature/        Pt100 (CVD), thermocouples (NIST ITS-90), response time
│   ├── flow/               Reynolds, orifice/Venturi (ISO 5167), turbine, Coriolis
│   ├── level/              hydrostatic, radar/ultrasonic time of flight
│   ├── valves/             characteristics, Cv sizing (IEC 60534), cavitation
│   └── hart/               FSK signal, frames, checksum, floats
├── components/
│   ├── brand/              tokens.ts (colours for SVG), Logo.astro
│   ├── ui/                 Slider, Segmented, Readout
│   ├── charts/             TrendChart, SignalScale, LinePlot
│   ├── instruments/        Tank, Transmitter, Gauge (reusable SVG parts)
│   └── labs/               LabFrame (shared shell) + one file per lab
├── content/lessons/        one folder per module, one .mdx per lesson
├── data/modules.ts         the curriculum: titles, topics, status
├── layouts/                BaseLayout, LessonLayout
├── pages/                  index, /learn/<module>/ (module page), /learn/<module>/<lesson>
└── styles/global.css       Tailwind + brand theme
tests/engine/               tests for src/engine
```

**Rule of thumb:** formulas go in `engine/`, drawings go in `instruments/`, and a `lab` combines the two with controls.

## Adding a lesson

1. Create `src/content/lessons/<module-id>/<nn-slug>.mdx` with frontmatter
   (`title`, `module`, `order`, `summary`, `minutes`, `objectives`).
2. Import any lab: `import MyLab from '@/components/labs/MyLab';`
   and use it with `<MyLab client:visible />`.
3. When a module gets its first lesson, set its `status` to `'live'` in `src/data/modules.ts`.

## Brand

| Token | Hex | Use |
| --- | --- | --- |
| `navy` | #1A2E40 | Titles, header, dark backgrounds |
| `navy-soft` | #2C3E50 | Large dark blocks, body text on light |
| `mist` | #BDC3C7 | Borders, secondary text on dark |
| `steel` | #7F8C8D | Secondary / helper text |
| `cloud` | #ECECEC | Page background, soft panels |
| `live` | #1ABC9C | Primary accent, healthy signals |
| `warn` | #F39C12 | Warnings, under/over-range |
| `ok` | #27AE60 | Pass / healthy |
| `fault` | #C0392B | Faults and alarms only |

Use them in Tailwind as `bg-navy`, `text-live`, `ring-mist`, and so on. Inside SVG, import `brand` from `components/brand/tokens.ts`.

## Deploy

Push to GitHub and enable **Pages → Source: GitHub Actions**. The workflow in `.github/workflows/deploy.yml` builds and publishes on every push to `main`. If the site lives at `username.github.io/livezero`, set `base: '/livezero'` in `astro.config.mjs`.

## Curriculum (all live)

| Module | Lessons |
| --- | --- |
| 00 Signals | live zero · ranges & scaling · loop power budget |
| 01 Drawings | tags & symbols (ISA, KKS) · lines & loops · interlocks |
| 02 Pressure | references · 5-valve manifold · calibration · switches & dampers · diaphragm seals · installation |
| 03 Temperature | RTDs · thermocouples & CJC · thermowells & response |
| 04 Flow | Reynolds · orifice & Venturi · turbine & Coriolis |
| 05 Level | hydrostatic · radar & ultrasonic · capacitance, switches, standpipes |
| 06 Valves | types & characteristics · Cv sizing · cavitation · actuators, fail-safe, PSVs |
| 07 HART & field | HART signal · frames & commands · troubleshooting · PACTware & loop checks |

## Ideas for later

- Arabic (RTL) version
- Progress tracking (which lessons are done)
- Module quizzes / certificates
- PID control module
