interface Bank {
  x: number;
  y: number;
  rx: number;
  ry: number;
}

// Each pair marks the midpoints of the two thresholds in the original artwork.
const diagonal = {
  file: "dragon-bridge-diagonal",
  width: 1024,
  height: 1536,
  entry: { x: 259, y: 181 },
  exit: { x: 790, y: 1457 },
};
const horizontal = {
  file: "dragon-bridge-side",
  width: 1536,
  height: 1024,
  entry: { x: 106, y: 574 },
  exit: { x: 1430, y: 574 },
};

function bridgeBetween(first: Bank, second: Bank): string {
  // Leave from the doorway and arrive on the open flank of the next island.
  const direction = Math.sign(second.x - first.x);
  let start = { x: first.x, y: first.y + first.ry * 0.92 };
  let end = {
    x: second.x - direction * second.rx * 0.82,
    y: second.y - second.ry * 0.48,
  };
  const steep = Math.abs(end.y - start.y) > Math.abs(end.x - start.x);
  const sprite = steep ? diagonal : horizontal;
  if (steep ? start.y > end.y : start.x > end.x) [start, end] = [end, start];

  const dx = end.x - start.x,
    dy = end.y - start.y;
  const mirror = dx < 0 ? -1 : 1;
  const artX = (sprite.exit.x - sprite.entry.x) * mirror;
  const artY = sprite.exit.y - sprite.entry.y;
  const scale = Math.hypot(dx, dy) / Math.hypot(artX, artY);
  const angle = ((Math.atan2(dy, dx) - Math.atan2(artY, artX)) * 180) / Math.PI;
  return `<g transform="translate(${start.x} ${start.y}) rotate(${angle}) scale(${scale * mirror} ${scale}) translate(${-sprite.entry.x} ${-sprite.entry.y})">
    <image href="/art/home/${sprite.file}.webp" width="${sprite.width}" height="${sprite.height}"/>
  </g>`;
}

export function bindIslandBridges(map: HTMLElement): () => void {
  const layer = map.querySelector<SVGSVGElement>(".h-bridges")!;
  const banks = [...map.querySelectorAll<HTMLElement>(".h-bank")];
  function draw() {
    const origin = map.getBoundingClientRect();
    const islands = banks.map((bank) => {
      const box = bank.getBoundingClientRect();
      return {
        x: box.left - origin.left + box.width / 2,
        y: box.top - origin.top + box.height * 0.49,
        rx: box.width * 0.4,
        ry: box.height * 0.2,
      };
    });
    if (islands.some((bank) => !bank.rx || !bank.ry)) return;

    layer.innerHTML = islands
      .slice(1)
      .map((end, i) => bridgeBetween(islands[i], end))
      .join("");
  }
  const observer = new ResizeObserver(draw);
  observer.observe(map);
  banks.forEach((bank) => observer.observe(bank));
  draw();
  return () => {
    observer.disconnect();
    layer.replaceChildren();
  };
}
