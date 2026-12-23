import * as Phaser from 'phaser';

class BootScene extends Phaser.Scene {
  readonly #onReady: () => void;

  constructor(onReady: () => void) {
    super('boot');
    this.#onReady = onReady;
  }

  create(): void {
    this.#onReady();
  }
}

/** Starts the single game canvas and returns its cleanup function. */
export function createGame(parent: HTMLElement, onReady: () => void): () => void {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    backgroundColor: '#fbe7b2',
    banner: false,
    scale: { mode: Phaser.Scale.RESIZE },
    scene: new BootScene(onReady),
  });
  return () => {
    game.destroy(true);
  };
}
