import { Message } from "@/types";
import { User, Sparkles } from "lucide-react";

interface MessageBubbleProps {
  message: Message;
}

export default function MessageBubble({ message }: MessageBubbleProps) {
  const isUser = message.role === "user";

  return (
    <div className={`flex w-full gap-4 p-4 rounded-lg transition-colors ${
      isUser ? "bg-slate-50 dark:bg-navy/40 border border-slate-100 dark:border-navy-800" : "bg-white dark:bg-navy/80 border border-slate-200 dark:border-navy-700"
    }`}>
      <div className={`flex h-8 w-8 shrink-0 select-none items-center justify-center rounded-md border shadow-sm ${
        isUser ? "bg-teal text-white border-teal" : "bg-navy text-teal border-navy-800"
      }`}>
        {isUser ? <User className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
      </div>
      <div className="flex-1 space-y-1 overflow-hidden px-1">
        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          {isUser ? "You" : "PakHelper AI"}
        </p>
        <div className="text-sm text-slate-800 dark:text-slate-200 break-words leading-relaxed">
          {message.content}
        </div>
      </div>
    </div>
  );
}
