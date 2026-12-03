// Žaidėjo statistikos surinkimas profiliui ir spausdinamai ataskaitai.

const RECENT_COUNT = 10; // kiek paskutinių rezultatų laikoma „dabartine forma“

/**
 * Progresas link tikslo.
 * Progresas (%) = paskutinių N rezultatų vidutinis tikslumas / tikslas · 100 (daugiausia 100).
 * Trūksta (p. p.) = tikslas − vidurkis.
 */
function computeProgress(recentAvg, target) {
  if (target == null || recentAvg == null) return null;
  const percent = Math.min(100, Math.round((recentAvg / target) * 1000) / 10);
  const gap = Math.round((target - recentAvg) * 100) / 100;
  return { percent, gap: Math.max(0, gap), reached: recentAvg >= target };
}

function buildPlayerStats(user) {
  const scores = require('../models/scoreModel'); // čia, kad testai su computeProgress neliestų DB
  const summary = scores.summaryByUser(user.id, {});
  const recent = scores.recentAccuracy(user.id, RECENT_COUNT);
  const target = user.target_accuracy;

  return {
    summary,
    recent,
    recentCount: RECENT_COUNT,
    target,
    progress: computeProgress(recent.avg_accuracy, target),
    atTargetCount: target != null ? scores.countAtLeast(user.id, target) : null,
    sShare: summary.count ? Math.round((summary.s_count / summary.count) * 100) : null,
    grades: scores.gradeDistribution(user.id),
    bests: scores.personalBests(user.id, 10),
    monthly: scores.monthly(user.id),
  };
}

module.exports = { buildPlayerStats, computeProgress, RECENT_COUNT };
