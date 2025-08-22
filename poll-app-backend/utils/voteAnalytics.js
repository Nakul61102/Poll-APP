// utils/voteAnalytics.js
export async function getRecentVotes(pollId, hours = 6) {
  return await db("vote")
    .where({ poll_id: pollId })
    .where('created_at', '>', new Date(Date.now() - hours * 60 * 60 * 1000))
    .select('*');
}

export function analyzeVotingTrend(votes) {
  if (votes.length === 0) return "steady voting pattern";
  
  const hourlyCounts = {};
  votes.forEach(vote => {
    const hour = new Date(vote.created_at).getHours();
    hourlyCounts[hour] = (hourlyCounts[hour] || 0) + 1;
  });

  const maxHour = Object.keys(hourlyCounts).reduce((a, b) => 
    hourlyCounts[a] > hourlyCounts[b] ? a : b
  );

  return `peak voting activity around ${maxHour}:00`;
}

export function analyzeTimePattern(votes) {
  const now = new Date();
  const oneHourAgo = new Date(now - 60 * 60 * 1000);
  const recentVotes = votes.filter(v => new Date(v.created_at) > oneHourAgo);
  
  if (recentVotes.length > votes.length * 0.3) {
    return "recent surge in voting";
  }
  return "consistent voting pattern";
}