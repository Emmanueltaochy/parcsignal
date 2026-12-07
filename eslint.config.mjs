import next from "eslint-config-next";

const config = [
  { ignores: ["src/generated/**", ".next/**", "landing/**", "samples/**", "public/sw.js"] },
  ...next,
];

export default config;
