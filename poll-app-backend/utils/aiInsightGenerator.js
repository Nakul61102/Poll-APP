// utils/aiInsightGenerator.js
const OpenAI = require('openai');

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export async function generateAIInsight(pollData, votesData) {
  try {
    const prompt = createInsightPrompt(pollData, votesData);
    
    const completion = await openai.chat.completions.create({
      model: process.env.OPENAI_MODEL || "gpt-3.5-turbo",
      messages: [
        {
          role: "system",
          content: "You are a helpful assistant that analyzes poll results and provides concise, insightful one-sentence summaries. Be engaging and informative."
        },
        {
          role: "user",
          content: prompt
        }
      ],
      max_tokens: 100,
      temperature: 0.7,
    });

    return completion.choices[0]?.message?.content?.trim() || generateFallbackInsight(pollData);
  } catch (error) {
    console.error("OpenAI API error:", error);
    return generateFallbackInsight(pollData);
  }
}

function createInsightPrompt(pollData, votesData) {
  const { question, options, total_votes_cache } = pollData;
  
  const optionsSummary = options.map(opt => 
    `${opt.text}: ${opt.votes_cache} votes (${Math.round((opt.votes_cache / total_votes_cache) * 100)}%)`
  ).join("\n");

  return `
Analyze this poll result and provide a concise, engaging one-sentence insight:

Poll Question: "${question}"
Total Votes: ${total_votes_cache}

Results:
${optionsSummary}

Recent voting pattern: ${votesData.recentTrend}

Please provide a single sentence that:
1. Highlights the leading option and its percentage
2. Mentions any interesting trend or pattern
3. Is engaging and easy to understand
4. Avoids generic phrases, be specific
`;
}

function generateFallbackInsight(pollData) {
  // Fallback to your existing rules-based insight
  const options = pollData.options.sort((a, b) => b.votes_cache - a.votes_cache);
  const totalVotes = pollData.total_votes_cache;
  
  if (options[0].votes_cache === options[1].votes_cache) {
    return `It's a tie between "${options[0].text}" and "${options[1].text}" with ${Math.round((options[0].votes_cache / totalVotes) * 100)}% each!`;
  }
  
  const percentage = Math.round((options[0].votes_cache / totalVotes) * 100);
  return `"${options[0].text}" leads with ${percentage}% of the votes.`;
}