export const TERMINAL_DEFENSE = {
  duration: 34,
  waves: [
    { at: 0, enemies: [[24,18,"crawler"],[27,18,"crawler"],[26,12,"sentry"]] },
    { at: 11, enemies: [[20,11,"drone"],[24,13,"crawler"],[27,17,"heavy"]] },
    { at: 23, enemies: [[21,4,"crawler"],[26,5,"sentry"],[25,15,"crawler"]] }
  ]
};

export const OPTIONAL_OBJECTIVES = {
  energyRifle: "Recover the experimental Energy Rifle",
  sentryWeakPoint: "Destroy a Security Sentry through its exposed core"
};
