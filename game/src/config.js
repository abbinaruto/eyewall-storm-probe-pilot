// EYEWALL sorties: three hurricanes, one research plane, rising stakes.
// Each sortie changes the storm's size, wind, turbulence and probe plan,
// so throttle discipline and the fuel/hull trade-off bite harder each time.

export const WORLD = {
  // Map units are nautical-mile-ish; altitude is feet, speed is knots.
  base: { x: 0, z: 0, name: "Kestrel Field" },
  runwayHeading: 0, // degrees, pointing north toward the storm
  runwayLength: 3.2,
  seaLevel: 0,
  ceiling: 14000,
};

export const PLANE = {
  name: "P-3 'Petrel'",
  stallSpeed: 82,
  cruiseSpeed: 210,
  maxSpeed: 320,
  climbRate: 2600, // feet per minute at full throttle, level wings
  turnRate: 26, // degrees per second at 45 degrees of bank
  fuelCapacity: 100,
  hull: 100,
  probes: 6,
};

export const SORTIES = [
  {
    id: 1,
    storm: "Hurricane LINA",
    category: 1,
    windKt: 74,
    eyeRadius: 9,
    bandRadius: 34,
    turbulence: 0.45,
    hail: 0.2,
    fuel: 100,
    probes: 6,
    timeLimit: 420,
    brief: "Lina is a polite Cat 1. Punch the eyewall, drop 3 probes, come home.",
    drops: [
      { label: "Outer band probe", radius: 26, minAlt: 2500, maxAlt: 7000, points: 300 },
      { label: "Eyewall probe", radius: 10.5, minAlt: 3500, maxAlt: 8000, points: 600 },
      { label: "Eye probe", radius: 3, minAlt: 2000, maxAlt: 6500, points: 500 },
    ],
  },
  {
    id: 2,
    storm: "Hurricane MARO",
    category: 3,
    windKt: 115,
    eyeRadius: 7,
    bandRadius: 40,
    turbulence: 0.75,
    hail: 0.55,
    fuel: 88,
    probes: 5,
    timeLimit: 400,
    brief: "Maro is Cat 3 and throwing hail. Four probes, tighter fuel, no sightseeing.",
    drops: [
      { label: "Rainband probe", radius: 30, minAlt: 3000, maxAlt: 7500, points: 300 },
      { label: "Eyewall probe", radius: 8.5, minAlt: 4000, maxAlt: 8500, points: 700 },
      { label: "Eye probe", radius: 2.5, minAlt: 2500, maxAlt: 7000, points: 600 },
      { label: "Exit wall probe", radius: 8.5, minAlt: 4000, maxAlt: 9000, points: 700 },
    ],
  },
  {
    id: 3,
    storm: "Hurricane VESK",
    category: 5,
    windKt: 160,
    eyeRadius: 5.5,
    bandRadius: 46,
    turbulence: 1.0,
    hail: 0.9,
    fuel: 80,
    probes: 5,
    timeLimit: 380,
    brief: "Vesk is Cat 5. The eye is a stadium, the wall is a fist. Five probes or bust.",
    drops: [
      { label: "Feeder band probe", radius: 34, minAlt: 3500, maxAlt: 8000, points: 350 },
      { label: "Eyewall probe", radius: 7, minAlt: 4500, maxAlt: 9000, points: 800 },
      { label: "Eye probe", radius: 2, minAlt: 3000, maxAlt: 7500, points: 700 },
      { label: "Second wall probe", radius: 7, minAlt: 4500, maxAlt: 9500, points: 800 },
      { label: "Trailing band probe", radius: 26, minAlt: 3000, maxAlt: 8000, points: 400 },
    ],
  },
];

export const GRADES = [
  { min: 0.92, grade: "S", note: "Textbook penetration. The forecasters are framing this one." },
  { min: 0.75, grade: "A", note: "Clean data, plane intact. Lina never stood a chance." },
  { min: 0.55, grade: "B", note: "Good science, some dents. The mechanics send their regards." },
  { min: 0.35, grade: "C", note: "You brought back data and most of an aeroplane." },
  { min: 0, grade: "D", note: "The storm kept the data. The sea kept the rest." },
];

export function gradeFor(fraction) {
  return GRADES.find((g) => fraction >= g.min) || GRADES[GRADES.length - 1];
}
