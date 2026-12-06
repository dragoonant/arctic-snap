import Phaser from 'phaser';
import { BattleScene } from './scenes/BattleScene';
import { RunScene } from './scenes/RunScene';

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: 1280,
  height: 720,
  backgroundColor: '#151a21',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [RunScene, BattleScene],
});

// KB rule 24 fallback for browsers that ignore the CSS: no text selection or context menu outside form fields.
const typing = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));
for (const type of ['selectstart', 'contextmenu'] as const) {
  document.addEventListener(type, (event) => {
    if (!typing(event.target)) event.preventDefault();
  });
}
