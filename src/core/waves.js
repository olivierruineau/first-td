/** Diamonds granted by the first victory of a level: what its bosses are worth. */
export const levelReward = (level) =>
  level.waves.reduce((sum, wave) => sum + (wave.boss?.diamonds ?? 0), 0);
