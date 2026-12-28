import { generateText } from 'ai';

export function isAiGatewayAvailable(): boolean {
  return Boolean(process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN);
}

export async function generateGroundedCompletion(input: {
  readonly system: string;
  readonly prompt: string;
}): Promise<string | null> {
  if (!isAiGatewayAvailable()) {
    return null;
  }

  try {
    const result = await generateText({
      model: 'openai/gpt-4o-mini',
      system: input.system,
      prompt: input.prompt,
      maxOutputTokens: 350,
    });
    return result.text.trim() || null;
  } catch {
    return null;
  }
}
