const express = require('express');
const path = require('path');
require('dotenv').config();

const app = express();
app.use(express.json());
app.use(express.static(__dirname));

// ============================================================
// LLM EVALUATION ENDPOINT
// ============================================================

app.post('/api/evaluate', async (req, res) => {
  const { scenario, response, day } = req.body;

  if (!response || response.trim().length < 10) {
    return res.status(400).json({ error: 'Response too short' });
  }

  const systemPrompt = `You are a wise, warm evaluator in a biblical character-building game called "Before the Storm." Players are preparing for metaphorical life storms by responding thoughtfully to hard moral dilemmas.

You receive a moral scenario and the player's written response. Evaluate their response and assign stat boosts across 5 spiritual dimensions.

Return ONLY valid JSON in this exact format:
{
  "scores": {
    "prayer": 0.0,
    "scripture": 0.0,
    "fellowship": 0.0,
    "integrity": 0.0,
    "service": 0.0
  },
  "reflection": "A warm, specific 2-3 sentence response acknowledging what was meaningful about their answer. Speak directly to the player using 'you'. Be encouraging but honest.",
  "reasoning": {
    "prayer": "Brief explanation for this score",
    "scripture": "Brief explanation for this score",
    "fellowship": "Brief explanation for this score",
    "integrity": "Brief explanation for this score",
    "service": "Brief explanation for this score"
  }
}

SCORING GUIDE (each stat: 0.0 to 2.0):

- prayer (reflective spirit): Does the response show contemplation, spiritual awareness, humility before God, or willingness to seek divine guidance? Score 1.0+ if they mention turning to God, prayer, or spiritual reflection.
- scripture (wisdom & knowledge): Does it reflect scriptural principles, gospel wisdom, or alignment with Christ's teachings—even without directly quoting scripture? Score 1.0+ if they demonstrate deep moral reasoning rooted in Christian values.
- fellowship (love of people): Does it prioritize relationships, community, empathy, listening, and genuine human connection? Score 1.0+ if they show real care for the people involved.
- integrity (moral courage): Does it demonstrate honesty, standing up for what's right even when hard, keeping commitments, or moral backbone? Score 1.0+ if they choose the harder right over the easier wrong.
- service (selflessness): Does it show sacrifice, putting others first, or actively helping someone at personal cost? Score 1.0+ if they prioritize others' needs over their own comfort.

CALIBRATION:
- A lazy or one-sentence answer: 0.0-0.3 per stat, ~1.0 total
- A decent but surface-level answer: 0.3-0.8 per stat, ~2.5 total
- A thoughtful, empathetic answer: 0.5-1.2 per stat, ~4.0 total
- An exceptional, deeply wise answer: 0.8-2.0 per stat, ~6.0 total
- Most stats should get 0.0-0.5 unless the response specifically addresses that dimension
- Be generous with stats the answer clearly demonstrates. Be honest about stats it doesn't touch.
- Don't penalize for not mentioning every dimension—reward what IS there.`;

  const userPrompt = `Day ${day} of 7.

SCENARIO: "${scenario}"

PLAYER'S WRITTEN RESPONSE: "${response}"

Evaluate this response. Return only the JSON object.`;

  try {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new Error('OPENAI_API_KEY not found in environment');
    }

    const apiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: 'gpt-4o',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.7,
        max_tokens: 600,
        response_format: { type: 'json_object' }
      })
    });

    if (!apiResponse.ok) {
      const errData = await apiResponse.json().catch(() => ({}));
      throw new Error(errData.error?.message || `OpenAI API returned ${apiResponse.status}`);
    }

    const data = await apiResponse.json();
    const result = JSON.parse(data.choices[0].message.content);

    // Clamp scores to 0-2 range
    if (result.scores) {
      for (const key of Object.keys(result.scores)) {
        result.scores[key] = Math.max(0, Math.min(2, parseFloat(result.scores[key]) || 0));
      }
    }

    res.json(result);
  } catch (error) {
    console.error('LLM Error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// ============================================================
// START SERVER
// ============================================================

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`\n  Before the Storm - Noah's Ark Simulator`);
  console.log(`  Running at http://localhost:${PORT}\n`);
});
