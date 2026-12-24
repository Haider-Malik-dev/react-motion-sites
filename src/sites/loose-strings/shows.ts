import type { Pose } from "./pose";

export type Show = {
  id: string;
  title: string;
  day: "Friday" | "Saturday" | "Sunday";
  time: string;
  minutes: number;
  age: string;
  text: string;
  pose: Pose;
};

const pose = (p: Partial<Pose>): Pose => ({
  hips: 148,
  lean: 0,
  head: 0,
  armL: -14,
  foreL: -8,
  armR: 14,
  foreR: 8,
  legL: -5,
  shinL: -2,
  legR: 5,
  shinR: 2,
  slack: 0,
  ...p,
});

export const SHOWS: Show[] = [
  {
    id: "giants-cold",
    title: "The Giant’s Cold",
    day: "Friday",
    time: "19:00",
    minutes: 45,
    age: "5 and up",
    text: "A giant sneezes and a village lands two miles north. The mayor would like it put back.",
    pose: pose({ hips: 153, lean: 34, head: 22, armL: 60, foreL: 150, armR: 74, foreR: 168, legL: -26, shinL: -34, legR: 24, shinR: -6 }),
  },
  {
    id: "hamlet",
    title: "Hamlet, Mostly",
    day: "Friday",
    time: "21:30",
    minutes: 60,
    age: "12 and up",
    text: "All of the deaths and about half of the talking, performed by two people with nine puppets.",
    pose: pose({ hips: 146, lean: -5, head: 14, armL: -34, foreL: 38, armR: 98, foreR: 150, legL: -14, shinL: -10, legR: 12, shinR: 4 }),
  },
  {
    id: "mrs-pike",
    title: "Mrs Pike Goes Swimming",
    day: "Saturday",
    time: "11:00",
    minutes: 35,
    age: "3 and up",
    text: "Mrs Pike is a fish. Mrs Pike can’t swim. It is going to be a long summer.",
    pose: pose({ hips: 178, lean: 74, head: -30, armL: 118, foreL: 104, armR: 84, foreR: 96, legL: -66, shinL: -98, legR: -92, shinR: -70 }),
  },
  {
    id: "spoon",
    title: "Teach a Spoon to Wave",
    day: "Saturday",
    time: "15:00",
    minutes: 90,
    age: "7 and up, with a grown-up",
    text: "A workshop. You bring a wooden spoon and go home with somebody who has opinions.",
    pose: pose({ hips: 149, lean: -4, head: -8, armL: -38, foreL: 34, armR: 140, foreR: 196 }),
  },
  {
    id: "quarrel",
    title: "The Quarrel",
    day: "Sunday",
    time: "12:00",
    minutes: 30,
    age: "All ages",
    text: "Two puppets, one puppeteer, no winner. Nobody says a word and everybody takes sides.",
    pose: pose({ hips: 146, lean: 7, head: 8, armL: -58, foreL: 52, armR: 58, foreR: -52, legL: -18, shinL: -4, legR: 16, shinR: 4 }),
  },
  {
    id: "everybody-down",
    title: "Everybody Down",
    day: "Sunday",
    time: "20:00",
    minutes: 50,
    age: "All ages",
    text: "The last show. Every puppet in the festival takes a bow, and then somebody finds the scissors.",
    pose: pose({ hips: 22, lean: 40, head: 58, armL: 30, foreL: 62, armR: 52, foreR: 80, legL: 82, shinL: 92, legR: 96, shinR: 84, slack: 1 }),
  },
];

export const DAYS = ["Friday", "Saturday", "Sunday"] as const;
