export const levelWaves = (level) => level.waves ?? generateWaves(level.waveGenerator, level.id);

/** Diamonds granted by the first victory of a level: what its bosses are worth. */
export const levelReward = (level) =>
  levelWaves(level).reduce((sum, wave) => sum + (wave.boss?.diamonds ?? 0), 0);

/**
 * Builds a wave table from a few parameters, for levels without hand-written waves.
 * Every parameter is optional.
 */
export function generateWaves(params, levelId) {
  const {
    count = levelId + 3,
    baseHp = 8 + levelId * 4,
    hpGrowth = 1.28,
    baseSpeed = 68 + levelId * 2,
    speedGrowth = 2,
    baseCount = 6 + levelId,
    countGrowth = 1,
    baseGold = 5,
    goldGrowthEvery = 3,
    baseInterval = 1.3,
    intervalFloor = 0.9,
    baseDelay = 5,
    delayBetween = 22,
    fastSpeedMult = 1.5,
    fastHpMult = 0.7,
    bossHpMultiplier = 5.5,
    bossGoldMultiplier = 3,
    bossDiamonds = 10 + levelId * 2,
    livesCostStep = 3,
  } = params;
  const bossWaveIndices = params.bossWaveIndices ?? (count >= 2 ? [2] : []);
  let defaultFast = -1;
  if (count >= 5) defaultFast = bossWaveIndices.includes(count - 2) ? count - 1 : count - 2;
  const fastWaveIndex = params.fastWaveIndex ?? defaultFast;

  return Array.from({ length: count }, (_, n) => {
    const i = n + 1;
    const fast = i === fastWaveIndex;
    const hp = baseHp * hpGrowth ** n * (fast ? fastHpMult : 1);
    const wave = {
      count: Math.round(baseCount + countGrowth * n),
      interval: fast ? 0.85 : Math.max(intervalFloor, baseInterval - 0.05 * n),
      delay: i === 1 ? baseDelay : delayBetween,
      hp,
      speed: (baseSpeed + speedGrowth * n) * (fast ? fastSpeedMult : 1),
      gold: baseGold + Math.trunc(n / goldGrowthEvery),
      livesCost: fast ? 1 : 1 + Math.trunc(n / livesCostStep),
    };
    if (fast) wave.type = 'fast';
    if (bossWaveIndices.includes(i)) {
      wave.boss = {
        hp: hp * bossHpMultiplier,
        speed: 55,
        gold: Math.trunc(wave.gold * bossGoldMultiplier),
        livesCost: 2,
        diamonds: bossDiamonds,
        delayAfter: 2,
      };
    }
    return wave;
  });
}
