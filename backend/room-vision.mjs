// Only the room recognition adapter handles the transient image payload.
export async function readRoom(photo, apiKey) {
  const prompt = `Look only at the supplied room photo. Give practical advice grounded in visible furniture. Goal: ${photo.goal}. Constraint: ${photo.constraint}. Visitor question: ${photo.extra || 'None'}. Return JSON with keys keep, move, measure and buy. Each value must be one to three actionable sentences in English. No brands or links.`;
  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST', redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(25000),
      headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model: 'gpt-4o-mini', store: false, response_format: { type: 'json_object' }, max_tokens: 900,
        messages: [{ role: 'user', content: [{ type: 'text', text: prompt }, { type: 'image_url', image_url: { url: `data:${photo.mime};base64,${photo.b64}` } }] }] }),
    });
    if (!response.ok) return null;
    const body = await response.json();
    const answer = JSON.parse(body.choices[0].message.content);
    const keys = ['keep', 'move', 'measure', 'buy'];
    if (!keys.every(k => typeof answer?.[k] === 'string' && answer[k].trim())) return null;
    return Object.fromEntries(keys.map(k => [k, answer[k].trim().slice(0, 1200)]));
  } catch { return null; }
}
