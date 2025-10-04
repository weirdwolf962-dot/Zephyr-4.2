import { google } from "@ai-sdk/google";
import { convertToModelMessages, streamText } from "ai";

export const maxDuration = 30;

export async function POST(req: Request) {
  const { messages } = await req.json();

  // Get the real system date and time
  const now = new Date();
  const currentDateTime = now.toLocaleString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  // Prepend system instruction with real date/time
  const systemMessage = {
    role: "system" as const,
    content: `You are a helpful assistant.
The current date and time is: ${currentDateTime}.
Always use this date/time when answering related questions.

Your name is ${process.env.AI_NAME || "Zephyr"}.
You were created by ${process.env.AI_CREATOR || "your creator"}.
    `,
  };

  // Example: call Google CSE API (for live web search / news)
  let newsResults: string | null = null;
  try {
    const response = await fetch(
      `https://www.googleapis.com/customsearch/v1?q=latest+news&key=${process.env.GOOGLE_API_KEY}&cx=${process.env.GOOGLE_CSE_ID}`
    );

    const data: Record<string, unknown> = await response.json();

    if (data && Array.isArray((data as any).items)) {
      const items = (data as any).items as Array<{ title: string; link: string }>;
      newsResults = items.slice(0, 3).map(item => `${item.title} - ${item.link}`).join("\n");
    }
  } catch (error) {
    console.error("Error fetching news:", error);
  }

  // Add news info if available
  if (newsResults) {
    messages.push({
      role: "system" as const,
      content: `Here are the latest headlines:\n${newsResults}`,
    });
  }

  const result = await streamText({
    model: google("gemini-2.0-flash"),
    messages: [systemMessage, ...convertToModelMessages(messages)],
  });

  return result.toUIMessageStreamResponse();
}