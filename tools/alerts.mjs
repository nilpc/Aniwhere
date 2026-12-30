// Each process reports the current minute and up to four preceding buckets.
export function assess(healthy,metrics,mediaFree,databaseFree) {
  const alerts=["db","api","web","media"].filter(name=>!healthy.includes(name+" healthy"));
  if (metrics.jobs.failed || metrics.jobs.stalled) alerts.push("publisher");
  if (!(mediaFree>=15)) alerts.push("media storage");
  if (!(databaseFree>=15)) alerts.push("database storage");
  const {recent}=metrics;
  if (recent.player_slow || recent.player_failure) alerts.push("playback");
  if (recent.player_stall_ms>900) alerts.push("rebuffering");
  for (const endpoint of ["viewer","playback","catalog","media"]) {
    const denied=(recent[endpoint+"_denied"]??0)+(recent[endpoint+"_limited"]??0);
    const successes=recent[endpoint+"_ok"]??0;
    if (denied>=10 && denied/(successes+denied)>=0.2) alerts.push(endpoint+" denials");
    if (recent[endpoint+"_failure"]) alerts.push(endpoint+" errors");
  }
  return alerts;
}
