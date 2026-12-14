/**
 * The LiveZero curriculum. Each module maps to a folder in src/content/lessons/.
 * Set `status: 'soon'` to show a module as "coming soon"; `planned` lists lesson titles not written yet.
 */
export interface Module {
  id: string; // folder name in src/content/lessons
  number: string;
  title: string;
  summary: string;
  topics: string[];
  status: 'live' | 'soon';
  /** Lesson titles not written yet, shown on the module page as "coming next". */
  planned?: string[];
}

export const modules: Module[] = [
  {
    id: '00-signals',
    number: '00',
    title: 'Signals & the 4–20 mA Loop',
    summary: 'The foundation everything else uses: live zero, scaling, loop power and fault signalling.',
    topics: ['Live zero', 'Scaling & ranges', 'Loop power budget', 'NAMUR NE 43'],
    status: 'live',
  },
  {
    id: '01-drawings',
    number: '01',
    title: 'Drawings, P&ID & Control Schematics',
    summary: 'Read instrument tags, symbols and loops like an engineer.',
    topics: ['ISA 5.1 tags & symbols', 'KKS codes', 'Signal lines', 'Loop diagrams', 'Interlocks'],
    status: 'live',
  },
  {
    id: '02-pressure',
    number: '02',
    title: 'Pressure Measurement',
    summary: 'From gauges to smart transmitters, and how to install and calibrate them.',
    topics: ['Absolute, gauge, vacuum', '5-valve manifolds', 'Calibration', 'Switches & dampers', 'Diaphragm seals', 'Installation'],
    status: 'live',
  },
  {
    id: '03-temperature',
    number: '03',
    title: 'Temperature Measurement',
    summary: 'RTDs, thermocouples and the details that make or break accuracy.',
    topics: ['RTDs', 'Thermocouples & CJC', 'Thermowells', 'Transmitters', 'Datasheets'],
    status: 'live',
  },
  {
    id: '04-flow',
    number: '04',
    title: 'Flow Measurement',
    summary: 'See why DP flow needs a square root and how each meter really works.',
    topics: ['Reynolds number', 'Orifice & Venturi', 'Turbine', 'Coriolis', 'Meter selection'],
    status: 'live',
  },
  {
    id: '05-level',
    number: '05',
    title: 'Level Measurement',
    summary: 'Radar, ultrasonic, capacitance and hydrostatic: when each one works.',
    topics: ['Hydrostatic / DP', 'Radar & ultrasonic', 'Capacitance', 'Switches & standpipes', 'Datasheets'],
    status: 'live',
  },
  {
    id: '06-valves',
    number: '06',
    title: 'Industrial & Control Valves',
    summary: 'Valve types, actuators, cavitation and Cv sizing, hands-on.',
    topics: ['Ball, globe, butterfly', 'Characteristics', 'Cv sizing', 'Cavitation', 'Actuators & PSVs'],
    status: 'live',
  },
  {
    id: '07-hart-field',
    number: '07',
    title: 'HART, Calibration & Field Practice',
    summary: 'Talk to smart instruments and troubleshoot loops like a field technician.',
    topics: ['HART principles', 'Commands & frames', 'Troubleshooting', 'PACTware', 'Loop checks'],
    status: 'live',
  },
];

export const moduleById = (id: string) => modules.find((m) => m.id === id);
