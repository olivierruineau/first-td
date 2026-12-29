// Prints how hard each level is: how much tougher enemies could be before the bots lose.
import levels from '../src/data/levels.json' with { type: 'json' };
import {
  CHILDREN,
  childUpgrades,
  EXPERTS,
  FIRST_CAMPAIGN,
  margin,
  playLevel,
} from '../tests/support/bot.js';

for (const level of levels.levels) {
  const campaign = FIRST_CAMPAIGN[level.id];
  // A child is not expected to spend diamonds on elements.
  const child = margin(level, CHILDREN, childUpgrades(level));
  // The best of every bot: the hasty players are sometimes beaten by the slow ones.
  const expert = Math.max(...[...EXPERTS, ...CHILDREN].map((p) => margin(level, [p], campaign)));
  const lives = CHILDREN.map((p) => playLevel(level, 'medium', p, childUpgrades(level)).lives);
  console.log(
    `niveau ${level.id} | enfant ×${child.toFixed(2)} | expert ×${expert.toFixed(2)} | ` +
      `vies de l'enfant en Moyen : ${lives.join(' / ')}`,
  );
}
