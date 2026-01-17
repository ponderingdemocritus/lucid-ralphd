# HackerNews Sentiment Analysis Agent

A Lucid Agent that performs sentiment analysis on HackerNews posts and comments. Built with the Lucid Agents SDK.

## Features

- **Analyze Text**: Perform sentiment analysis on any provided text
- **Analyze HN Stories**: Get sentiment analysis for a specific HackerNews story including its comments
- **Analyze Top Stories**: Analyze sentiment distribution across the current top stories on HackerNews

## Quick Start

```sh
# Install dependencies
bun install

# Run tests
bun test

# Start the agent in development mode
bun run dev

# Start the agent in production mode
bun run start
```

The agent will be available at `http://localhost:3000`.

## Entrypoints

### 1. analyze-text

Analyzes the sentiment of provided text.

**Input:**
```json
{
  "text": "This is excellent and amazing! Great work."
}
```

**Output:**
```json
{
  "text": "This is excellent and amazing! Great work.",
  "sentiment": "positive",
  "score": 0.25
}
```

### 2. analyze-story

Analyzes sentiment of a HackerNews story and its comments.

**Input:**
```json
{
  "storyId": 1
}
```

**Output:**
```json
{
  "storyId": 1,
  "title": "Y Combinator",
  "url": "http://ycombinator.com",
  "titleSentiment": "neutral",
  "textSentiment": null,
  "commentCount": 15,
  "analyzedComments": 10,
  "commentSentiments": [...],
  "overallSentiment": "positive",
  "overallScore": 0.12
}
```

### 3. analyze-top-stories

Analyzes sentiment distribution across top HackerNews stories.

**Input:**
```json
{
  "limit": 10
}
```

**Output:**
```json
{
  "analyzed": 10,
  "stories": [...],
  "sentimentDistribution": {
    "positive": 4,
    "neutral": 5,
    "negative": 1
  },
  "averageScore": 0.05
}
```

## API Endpoints

Once running, the agent exposes these HTTP endpoints:

- `POST /entrypoints/analyze-text/invoke` - Analyze text sentiment
- `POST /entrypoints/analyze-story/invoke` - Analyze HN story sentiment
- `POST /entrypoints/analyze-top-stories/invoke` - Analyze top stories sentiment
- `GET /.well-known/agent.json` - Agent manifest

## Testing

Run the test suite:

```sh
bun test
```

All tests include:
- Text sentiment analysis (positive, negative, neutral)
- HackerNews story analysis
- Top stories analysis with sentiment distribution
- Input validation
- API manifest verification

## Project Structure

- `src/lib/agent.ts` - Main agent implementation with all entrypoints
- `src/lib/agent.test.ts` - Comprehensive test suite
- `src/index.ts` - HTTP server setup
- `.env` - Environment configuration

## Configuration

The agent requires these environment variables (configured in `.env`):

```env
AGENT_NAME=hn-sentiment
AGENT_VERSION=0.1.0
AGENT_DESCRIPTION=Analyze sentiment of HackerNews posts and comments
FACILITATOR_URL=https://facilitator.daydreams.systems
NETWORK=base-sepolia
PAYMENTS_RECEIVABLE_ADDRESS=0x0000000000000000000000000000000000000000
```

## Technology Stack

- **Lucid Agents SDK**: Agent framework with payment capabilities
- **Bun**: JavaScript runtime and package manager
- **TypeScript**: Type-safe development
- **Hono**: Web framework adapter
- **Zod**: Schema validation
- **HackerNews API**: Data source for stories and comments

## Sentiment Analysis

The agent uses a lexicon-based approach with positive and negative word lists to calculate sentiment scores. Scores are normalized by text length and classified as:

- **Positive**: score > 0.05
- **Negative**: score < -0.05
- **Neutral**: -0.05 ≤ score ≤ 0.05

## License

MIT
