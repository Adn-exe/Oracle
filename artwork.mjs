import { writeFileSync } from "node:fs";
let seed = 132;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
function write(name, art, w = 800, h = 420) {
  writeFileSync(
    "public/" + name + ".svg",
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice">${art}</svg>`,
  );
}
const stars = repeat(
  220,
  () =>
    `<circle cx="${rand() * 800}" cy="${rand() * 420}" r="${rand() * 2.4}" fill="white" opacity="${rand()}"/>`,
);
for (const [i, [a, b, c]] of [
  ["190d36", "f3438f", "ffcd64"],
  ["130d28", "8756ff", "f2d6ff"],
  ["001b24", "00969e", "94ffe1"],
  ["36100e", "fc5127", "ffe98e"],
  ["020a38", "2076ff", "88cbff"],
].entries()) {
  let art = `<defs><linearGradient id="s" x2="0" y2="1"><stop stop-color="#${a}"/><stop offset=".65" stop-color="#${b}"/><stop offset="1" stop-color="#${c}"/></linearGradient><linearGradient id="m" x2="0" y2="1"><stop stop-color="#${c}"/><stop offset="1" stop-color="#${b}"/></linearGradient></defs><rect width="800" height="420" fill="url(#s)"/>${stars}`;
  if (i === 1 || i === 3) {
    art +=
      '<rect width="800" height="420" opacity=".5" fill="#080413"/>' +
      repeat(
        85,
        (j) =>
          `<ellipse cx="${400 + Math.cos(j / 13) * 145}" cy="${210 + Math.sin(j / 13) * 82}" rx="${i === 1 ? 205 : 305}" ry="85" transform="rotate(${j * 2.1} 400 210)" stroke="url(#m)" stroke-width="4" fill="#${a}" fill-opacity=".15"/>`,
      );
  } else {
    art += '<circle cx="405" cy="182" r="118" fill="url(#m)"/>';
    if (i === 0)
      art += repeat(
        9,
        (j) =>
          `<rect x="280" y="${170 + j * 14}" width="250" height="${j + 1}" fill="#f3438f"/>`,
      );
    for (let k = 0; k < 5; k++) {
      const path = repeat(161, (j) => {
        let x = j * 5,
          y =
            265 +
            38 * k -
            Math.abs(x - 400) * 0.35 +
            38 * Math.sin(x / 63 + k * 4) +
            14 * Math.sin(x / 19 + k) +
            rand() * 15;
        return x + "," + Math.round(y) + " ";
      });
      art += `<polygon fill="#${a}" opacity="${0.45 + k * 0.135}" points="0,420 ${path}800,420"/>`;
    }
  }
  write("art" + i, art);
}
write(
  "orbit",
  `<defs><radialGradient id="a"><stop stop-color="#ffca70" stop-opacity=".23"/><stop offset="1" stop-color="#ffbf66" stop-opacity="0"/></radialGradient></defs><circle cx="565" cy="195" r="240" fill="url(#a)"/>${stars}` +
    repeat(
      6,
      (i) =>
        `<circle cx="565" cy="192" r="${106 + i * 32}" fill="none" stroke="#ffce79" stroke-width="1.5" opacity="${0.55 - i * 0.085}" stroke-dasharray="${i % 2 ? "3 7" : "none"}"/>`,
    ) +
    repeat(
      58,
      (i) =>
        `<path d="M0 ${250 + i * 5} Q220 ${85 + i * 6} 385 ${248 + i * 2} T800 ${185 - i * 2}" stroke="#ebba6e" stroke-width="1.4" opacity=".52" fill="none"/>`,
    ) +
    repeat(
      6,
      (i) =>
        `<circle cx="${565 + 138 * Math.cos(i * 1.6)}" cy="${192 + 138 * Math.sin(i * 1.6)}" r="5" fill="#ffdc92"/>`,
    ),
);
