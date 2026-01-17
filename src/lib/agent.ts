import { z } from "zod";

import { createAgentApp } from "@lucid-agents/hono";

import { createAgent } from "@lucid-agents/core";
import { http } from "@lucid-agents/http";
import { payments, paymentsFromEnv } from "@lucid-agents/payments";

const agent = await createAgent({
  name: process.env.AGENT_NAME ?? "hn-sentiment",
  version: process.env.AGENT_VERSION ?? "0.1.0",
  description: process.env.AGENT_DESCRIPTION ?? "Analyze sentiment of HackerNews posts and comments",
})
  .use(http())
  .use(payments({ config: paymentsFromEnv() }))
  .build();

const { app, addEntrypoint } = await createAgentApp(agent);

// HackerNews API base URL
const HN_API_BASE = "https://hacker-news.firebaseio.com/v0";

// Fetch HackerNews item (story or comment)
async function fetchHNItem(itemId: number) {
  const response = await fetch(`${HN_API_BASE}/item/${itemId}.json`);
  if (!response.ok) {
    throw new Error(`Failed to fetch HN item ${itemId}: ${response.statusText}`);
  }
  return await response.json();
}

// Fetch top stories
async function fetchTopStories(limit = 10) {
  const response = await fetch(`${HN_API_BASE}/topstories.json`);
  if (!response.ok) {
    throw new Error(`Failed to fetch top stories: ${response.statusText}`);
  }
  const storyIds = await response.json();
  return storyIds.slice(0, limit);
}

// Simple sentiment analysis function
function analyzeSentiment(text: string): { score: number; label: string } {
  const lowerText = text.toLowerCase();

  // Positive words
  const positiveWords = [
    'good', 'great', 'excellent', 'awesome', 'amazing', 'love', 'best',
    'wonderful', 'fantastic', 'perfect', 'impressive', 'brilliant',
    'outstanding', 'superb', 'beautiful', 'helpful', 'useful', 'excited',
    'happy', 'thank', 'thanks', 'interesting', 'nice', 'smart', 'elegant'
  ];

  // Negative words
  const negativeWords = [
    'bad', 'terrible', 'awful', 'horrible', 'worst', 'hate', 'poor',
    'disappointing', 'broken', 'useless', 'wrong', 'stupid', 'dumb',
    'annoying', 'frustrating', 'confused', 'problem', 'issue', 'bug',
    'crash', 'fail', 'failed', 'error', 'slow', 'waste', 'sucks'
  ];

  let score = 0;
  const words = lowerText.split(/\s+/);

  for (const word of words) {
    if (positiveWords.some(pw => word.includes(pw))) {
      score += 1;
    }
    if (negativeWords.some(nw => word.includes(nw))) {
      score -= 1;
    }
  }

  // Normalize score
  const normalizedScore = words.length > 0 ? score / words.length : 0;

  let label = "neutral";
  if (normalizedScore > 0.05) {
    label = "positive";
  } else if (normalizedScore < -0.05) {
    label = "negative";
  }

  return { score: normalizedScore, label };
}

// Schema for analyzing a single text
const analyzeTextSchema = z.object({
  text: z.string().min(1, "Please provide text to analyze."),
});

addEntrypoint({
  key: "analyze-text",
  description: "Analyze sentiment of provided text",
  input: analyzeTextSchema,
  handler: async (ctx) => {
    const input = ctx.input as z.infer<typeof analyzeTextSchema>;
    const sentiment = analyzeSentiment(input.text);

    return {
      output: {
        text: input.text,
        sentiment: sentiment.label,
        score: sentiment.score,
      },
    };
  },
});

// Schema for analyzing a HackerNews story
const analyzeStorySchema = z.object({
  storyId: z.number().int().positive("Story ID must be a positive integer"),
});

addEntrypoint({
  key: "analyze-story",
  description: "Analyze sentiment of a HackerNews story and its comments",
  input: analyzeStorySchema,
  handler: async (ctx) => {
    const input = ctx.input as z.infer<typeof analyzeStorySchema>;

    try {
      const story = await fetchHNItem(input.storyId);

      if (!story) {
        throw new Error(`Story ${input.storyId} not found`);
      }

      // Analyze story title and text
      const titleSentiment = analyzeSentiment(story.title || "");
      const textSentiment = story.text ? analyzeSentiment(story.text) : null;

      // Analyze comments if available
      const commentSentiments = [];
      if (story.kids && story.kids.length > 0) {
        // Analyze first 10 comments
        const commentIds = story.kids.slice(0, 10);
        for (const commentId of commentIds) {
          try {
            const comment = await fetchHNItem(commentId);
            if (comment && comment.text) {
              const sentiment = analyzeSentiment(comment.text);
              commentSentiments.push({
                id: commentId,
                sentiment: sentiment.label,
                score: sentiment.score,
              });
            }
          } catch (err) {
            // Skip failed comments
            console.error(`Failed to fetch comment ${commentId}:`, err);
          }
        }
      }

      // Calculate overall sentiment
      const allScores = [
        titleSentiment.score,
        ...(textSentiment ? [textSentiment.score] : []),
        ...commentSentiments.map(c => c.score),
      ];
      const avgScore = allScores.reduce((a, b) => a + b, 0) / allScores.length;
      const overallLabel = avgScore > 0.05 ? "positive" : avgScore < -0.05 ? "negative" : "neutral";

      return {
        output: {
          storyId: input.storyId,
          title: story.title,
          url: story.url,
          titleSentiment: titleSentiment.label,
          textSentiment: textSentiment?.label,
          commentCount: story.kids?.length || 0,
          analyzedComments: commentSentiments.length,
          commentSentiments,
          overallSentiment: overallLabel,
          overallScore: avgScore,
        },
      };
    } catch (error) {
      throw new Error(`Failed to analyze story: ${error instanceof Error ? error.message : String(error)}`);
    }
  },
});

// Schema for analyzing top stories
const analyzeTopStoriesSchema = z.object({
  limit: z.number().int().positive().max(30).default(10),
});

addEntrypoint({
  key: "analyze-top-stories",
  description: "Analyze sentiment of top HackerNews stories",
  input: analyzeTopStoriesSchema,
  handler: async (ctx) => {
    const input = ctx.input as z.infer<typeof analyzeTopStoriesSchema>;

    try {
      const storyIds = await fetchTopStories(input.limit);
      const results = [];

      for (const storyId of storyIds) {
        try {
          const story = await fetchHNItem(storyId);
          if (story && story.title) {
            const titleSentiment = analyzeSentiment(story.title);
            results.push({
              id: storyId,
              title: story.title,
              url: story.url,
              sentiment: titleSentiment.label,
              score: titleSentiment.score,
              commentCount: story.kids?.length || 0,
            });
          }
        } catch (err) {
          console.error(`Failed to analyze story ${storyId}:`, err);
        }
      }

      // Calculate overall sentiment distribution
      const sentimentCounts = results.reduce((acc, r) => {
        acc[r.sentiment] = (acc[r.sentiment] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      const avgScore = results.reduce((sum, r) => sum + r.score, 0) / results.length;

      return {
        output: {
          analyzed: results.length,
          stories: results,
          sentimentDistribution: sentimentCounts,
          averageScore: avgScore,
        },
      };
    } catch (error) {
      throw new Error(`Failed to analyze top stories: ${error instanceof Error ? error.message : String(error)}`);
    }
  },
});

/**
 * Example entrypoint that demonstrates direct invocation and task-based operations.
 *
 * Direct Invocation (synchronous):
 * - Use `agent.a2a?.client.invoke(card, skillId, input)` for immediate results
 * - Returns result immediately, blocks until handler completes
 * - Good for short-running operations
 *
 * Task-Based Operations (asynchronous):
 * - Use `agent.a2a?.client.sendMessage(card, skillId, input)` to create a task
 * - Returns taskId immediately, task runs asynchronously
 * - Poll `agent.a2a?.client.getTask(card, taskId)` to get result
 * - Or subscribe via `agent.a2a?.client.subscribeTask(card, taskId, emit)` for SSE updates
 * - Good for long-running operations or when you need task status tracking
 *
 * Example (Task-Based):
 * ```typescript
 * // Create task
 * const { taskId } = await agent.a2a?.client.sendMessage(card, 'process', input);
 *
 * // Poll for completion
 * let task;
 * while (true) {
 *   task = await agent.a2a?.client.getTask(card, taskId);
 *   if (task.status === 'completed' || task.status === 'failed') break;
 *   await new Promise(resolve => setTimeout(resolve, 100));
 * }
 *
 * if (task.status === 'completed') {
 *   const result = task.result;
 * }
 * ```
 */

export { app };