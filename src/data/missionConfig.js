export const TERMINAL_DEFENSE = {
  duration: 34,
  waves: [
    { at: 0, enemies: [[24,18,"crawler"],[27,18,"crawler"],[26,12,"sentry"]] },
    { at: 11, earliest: 8, latest: 15, enemies: [[20,11,"drone"],[24,13,"crawler"],[27,17,"heavy"]] },
    { at: 23, earliest: 20, latest: 27, enemies: [[19,19,"crawler"],[27,19,"sentry"],[25,12,"crawler"]] }
  ],
  fallbackCells: [[19,10],[19,18],[23,18],[27,14],[27,19],[25,12]]
};

export const OPTIONAL_OBJECTIVES = {
  auxiliaryGrid: "Restore all auxiliary circuits",
  energyRifle: "Recover the experimental Energy Rifle",
  sentryWeakPoint: "Destroy a Security Sentry through its exposed core"
};
