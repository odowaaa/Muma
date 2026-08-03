import { ChatPanel } from "./chat-panel";

export default function ChatPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">AI Chat Assistant</h2>
        <p className="text-muted-foreground">
          Ask it to research trends, plan a calendar, write scripts, or report on analytics.
        </p>
      </div>
      <ChatPanel />
    </div>
  );
}
