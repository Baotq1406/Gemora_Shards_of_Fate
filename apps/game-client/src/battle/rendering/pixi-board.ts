import { Container, Sprite, Texture, WebGLRenderer } from "pixi.js";
import { ACTIONS, SIZE, type Board } from "@gemora/game-core";
import {
  gemMoves,
  modifiers,
  tileArt,
  type BoardRenderer,
} from "./board-renderer";

type Gem = { node: Container; face: Sprite; mark: Sprite; generation: number };
type Tween = (progress: number) => void;
const colors = {
  attack: 0xf6be42,
  heal: 0xff789a,
  guard: 0x93dc5a,
  mana: 0x64d6ff,
  rage: 0xff9048,
  prism: 0xd3a2ff,
};

/** The board owns these textures. The same art can still be used independently by the HUD. */
async function loadTexture(url: string): Promise<Texture> {
  const image = new Image();
  image.src = url;
  await image.decode();
  if (url.endsWith(".svg")) {
    // The source SVGs have a viewBox without intrinsic pixel dimensions.
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 160;
    canvas.getContext("2d")!.drawImage(image, 0, 0, 160, 160);
    return Texture.from(canvas, true);
  }
  return Texture.from(image, true);
}

export async function createPixiBoard(
  board: HTMLElement,
  cells: HTMLElement[],
  onLoss: () => void,
  lifetime: AbortSignal,
  onAnimationFrame: (time: number, continues: boolean) => void,
): Promise<BoardRenderer> {
  const textures = new Map<string, Texture>();
  const urls = [...ACTIONS, "prism" as const].map((kind) => [
    kind,
    tileArt(kind),
  ]);
  for (const [special, file] of Object.entries(modifiers))
    urls.push([special, `/art/board/${file}.svg`]);
  // Settle every load before disposing a partial batch.
  const loaded = await Promise.allSettled(
    urls.map(async ([key, url]) => textures.set(key, await loadTexture(url))),
  );
  const gpu = new WebGLRenderer();
  try {
    // Navigation may win the race with image decoding or asynchronous GPU setup.
    lifetime.throwIfAborted();
    const failure = loaded.find((result) => result.status === "rejected");
    if (failure?.status === "rejected") throw failure.reason;
    await gpu.init({
      width: 1,
      height: 1,
      backgroundAlpha: 0,
      antialias: false,
      resolution: Math.min(devicePixelRatio, 2),
    });
    lifetime.throwIfAborted();
    return new PixiBoard(board, cells, gpu, textures, onLoss, onAnimationFrame);
  } catch (error) {
    if (gpu.gl) gpu.destroy();
    for (const texture of textures.values()) texture.destroy(true);
    throw error;
  }
}

/** Coordinates are measured in grid steps. Resizing during a fall scales the whole scene. */
class PixiBoard implements BoardRenderer {
  private scene = new Container();
  private layer = new Container();
  private effects = new Container();
  private gems = new Map<number, Gem>();
  private freeGems: Gem[] = [];
  private particles: Sprite[] = [];
  private tiles: Board = [];
  private frame = 0;
  private jobs = new Set<(time: number) => void>();
  private observer: ResizeObserver;
  private dead = false;
  private flight: Container | undefined;
  private still: HTMLCanvasElement | undefined;
  private cellSide = 1;

  constructor(
    private board: HTMLElement,
    private cells: HTMLElement[],
    private gpu: WebGLRenderer,
    private textures: Map<string, Texture>,
    private onLoss: () => void,
    private onAnimationFrame: (time: number, continues: boolean) => void,
  ) {
    const canvas = gpu.canvas;
    canvas.className = "b-pixi-board";
    canvas.setAttribute("aria-hidden", "true");
    board.append(canvas);
    this.scene.addChild(this.layer, this.effects);
    this.layer.sortableChildren = true;
    this.resize();
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(board);
    canvas.addEventListener("webglcontextlost", onLoss);
    document.addEventListener("visibilitychange", this.visibility);
  }

  private resize() {
    if (this.dead || this.flight) return;
    const box = this.board.getBoundingClientRect();
    const cell = this.cells[0].getBoundingClientRect();
    const step = this.cells[1].getBoundingClientRect().left - cell.left;
    if (step <= 0) return;
    this.gpu.resize(
      this.board.clientWidth,
      this.board.clientHeight,
      Math.min(devicePixelRatio, 2),
    );
    this.scene.position.set(
      cell.left - box.left - this.board.clientLeft + cell.width / 2,
      cell.top - box.top - this.board.clientTop + cell.height / 2,
    );
    this.scene.scale.set(step);
    this.cellSide = this.cells[0].clientWidth / step;
    for (const gem of this.gems.values()) this.sizeGem(gem);
    this.paint();
  }

  private sizeGem(gem: Gem) {
    const side = this.cellSide;
    gem.face.setSize(side * 0.94, side * 0.94);
    gem.mark.setSize(side, side);
  }

  private createGem(): Gem {
    const node = this.layer.addChild(new Container());
    const face = node.addChild(new Sprite());
    const mark = node.addChild(new Sprite());
    face.anchor.set(0.5);
    mark.anchor.set(0.5);
    return { node, face, mark, generation: 0 };
  }

  sync(tiles: Board) {
    if (tiles === this.tiles) return;
    this.tiles = tiles;
    const used = new Set<number>();
    for (const tile of tiles) if (tile) used.add(tile.id);
    // Release first so even a full replacement fits the board's 49 views.
    // Hidden views stay attached to the layer and share its destruction lifetime.
    for (const [id, gem] of this.gems) {
      if (used.has(id)) continue;
      this.gems.delete(id);
      gem.generation++;
      gem.node.visible = false;
      gem.node.scale.set(1);
      gem.node.zIndex = 0;
      this.freeGems.push(gem);
    }
    tiles.forEach((tile, i) => {
      if (!tile) return;
      let gem = this.gems.get(tile.id);
      if (!gem) {
        gem = this.freeGems.pop() ?? this.createGem();
        this.gems.set(tile.id, gem);
      }
      gem.node.visible = true;
      gem.face.texture = this.textures.get(tile.kind)!;
      gem.mark.visible = tile.special in modifiers;
      if (gem.mark.visible) gem.mark.texture = this.textures.get(tile.special)!;
      this.sizeGem(gem);
      gem.node.position.set(i % SIZE, Math.floor(i / SIZE));
    });
    // Coalesce sync and travel: the first painted position must be the origin of the move.
    if (!this.frame && !document.hidden)
      this.frame = requestAnimationFrame(this.tick);
  }

  private paint() {
    if (!this.dead && !document.hidden && this.tiles.length)
      this.gpu.render(this.flight ?? this.scene);
  }
  private visibility = () => {
    if (document.hidden) this.stop();
    else this.paint();
  };
  // One demand-driven loop for concurrent gem and particle animations; no idle ticker.
  private tick = (time: number) => {
    this.frame = 0;
    const animatingBoard = this.jobs.size > 0 && !this.flight;
    for (const job of this.jobs) job(time);
    this.paint();
    if (animatingBoard && !this.dead && !document.hidden && this.tiles.length)
      this.onAnimationFrame(time, this.jobs.size > 0);
    if (this.jobs.size) this.frame = requestAnimationFrame(this.tick);
  };
  private animate(duration: number, update: Tween): Promise<void> {
    if (this.dead || document.hidden) {
      update(1);
      return Promise.resolve();
    }
    const start = performance.now();
    update(0);
    return new Promise((resolve) => {
      const job = (time: number) => {
        const t = Math.min(1, Math.max(0, (time - start) / duration));
        update(t);
        if (t === 1) {
          this.jobs.delete(job);
          resolve();
        }
      };
      this.jobs.add(job);
      if (!this.frame) this.frame = requestAnimationFrame(this.tick);
    });
  }

  async travel(
    current: Board,
    previous: Board,
    falling: boolean,
    raised?: number,
    returning = false,
  ) {
    await Promise.all(
      gemMoves(current, previous, falling, returning).map(
        ({ id, index, x, y, dx, dy, duration }) => {
          const gem = this.gems.get(id)!;
          const generation = gem.generation;
          gem.node.zIndex = index === raised ? 2 : 1;
          return this.animate(duration, (t) => {
            if (gem.generation !== generation) return;
            const left = falling ? 1 - t * t : (1 - t) ** 3;
            gem.node.position.set(x + dx * left, y + dy * left);
            if (t === 1) gem.node.zIndex = 0;
          });
        },
      ),
    );
  }

  async pulse(index: number, clearing: boolean, duration: number) {
    const id = this.tiles[index]?.id;
    const gem = id === undefined ? undefined : this.gems.get(id);
    if (!gem) return;
    // Bonus pulses can outlive a clear. Only the original tile may scale its view.
    const generation = gem.generation;
    await this.animate(duration, (t) => {
      if (gem.generation === generation)
        gem.node.scale.set(1 + 0.13 * (clearing ? t : Math.sin(t * Math.PI)));
    });
    if (!this.dead && gem.generation === generation) gem.node.scale.set(1);
  }

  burst(current: Board, removed: number[]) {
    for (const index of removed) {
      const tile = current[index];
      if (tile) this.gems.get(tile.id)!.node.visible = false;
    }
    const count = Math.min(40, removed.length * 4);
    const chips = Array.from({ length: count }, (_, i) => {
      const index = removed[i % removed.length];
      const sprite =
        this.particles[i] ?? this.effects.addChild(new Sprite(Texture.WHITE));
      this.particles[i] = sprite;
      sprite.visible = true;
      sprite.anchor.set(0.5);
      sprite.tint = colors[current[index]!.kind];
      sprite.setSize(0.08, 0.045);
      const angle = Math.random() * Math.PI * 2;
      return {
        sprite,
        x: index % SIZE,
        y: Math.floor(index / SIZE),
        dx: Math.cos(angle) * 0.55,
        dy: Math.sin(angle) * 0.55,
        angle,
      };
    });
    void this.animate(280, (t) => {
      for (const { sprite, x, y, dx, dy, angle } of chips) {
        sprite.position.set(x + dx * t, y + dy * t + 0.28 * t * t);
        sprite.rotation = angle + t * 3;
        sprite.alpha = 1 - t;
        sprite.visible = t < 1;
      }
    });
  }

  /** The board is stationary during payout. Keep one still under the reward tray and
   * reuse its GL context for a small moving canvas, even on wide desktop layouts. */
  async manaFlight(source: HTMLElement, target: HTMLElement) {
    if (this.dead || document.hidden) return;
    this.paint();
    const canvas = this.gpu.canvas;
    const still = document.createElement("canvas");
    still.width = canvas.width;
    still.height = canvas.height;
    const copy = still.getContext("2d");
    if (!copy) return;
    copy.drawImage(canvas, 0, 0);
    this.still = still;
    still.className = "b-board-still";
    still.setAttribute("aria-hidden", "true");
    this.board.append(still);
    const flight = (this.flight = new Container());
    const gem = flight.addChild(new Sprite(this.textures.get("mana")!));
    gem.anchor.set(0.5);
    gem.position.set(28, 28);
    const sparkles = Array.from({ length: 5 }, () => {
      const sprite = flight.addChild(new Sprite(Texture.WHITE));
      sprite.anchor.set(0.5);
      sprite.tint = 0x9cecff;
      return sprite;
    });
    try {
      document.body.append(canvas);
      canvas.classList.add("b-mana-flight");
      this.gpu.resize(56, 56);
      await this.animate(320, (t) => {
        // Read both anchors together so scrolling and orientation changes track the pet.
        const a = source.getBoundingClientRect(),
          z = target.getBoundingClientRect();
        const x = (a.left + a.width / 2) * (1 - t) + (z.left + z.width / 2) * t;
        const y =
          (a.top + a.height / 2) * (1 - t) +
          (z.top + z.height / 2) * t -
          32 * Math.sin(Math.PI * t);
        canvas.style.transform = `translate(${x - 28}px,${y - 28}px)`;
        gem.setSize(22 + 6 * Math.sin(t * Math.PI));
        gem.rotation = 0.3 * Math.sin(t * Math.PI);
        sparkles.forEach((spark, i) => {
          const angle = (i * Math.PI * 2) / 5 + t * 3,
            radius = 9 + 12 * Math.sin(Math.PI * t);
          spark.position.set(
            28 + radius * Math.cos(angle),
            28 + radius * Math.sin(angle),
          );
          spark.setSize(2 + 2 * Math.sin(Math.PI * t));
          spark.rotation = angle;
        });
      });
    } finally {
      if (!this.dead) {
        this.flight = undefined;
        flight.destroy({ children: true });
        canvas.classList.remove("b-mana-flight");
        canvas.style.removeProperty("transform");
        this.board.append(canvas);
        this.resize();
        still.remove();
        this.still = undefined;
      }
    }
  }
  stop() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    for (const job of this.jobs) job(Infinity);
    this.paint();
  }
  destroy() {
    this.dead = true;
    this.stop();
    this.observer.disconnect();
    document.removeEventListener("visibilitychange", this.visibility);
    this.gpu.canvas.removeEventListener("webglcontextlost", this.onLoss);
    this.gpu.canvas.remove();
    this.still?.remove();
    this.flight?.destroy({ children: true });
    this.scene.destroy({ children: true });
    this.freeGems.length = 0;
    this.gems.clear();
    this.gpu.destroy();
    for (const texture of this.textures.values()) texture.destroy(true);
  }
}
