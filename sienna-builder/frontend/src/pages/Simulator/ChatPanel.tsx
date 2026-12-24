import { useRef, useEffect, useState, KeyboardEvent } from 'react';
import { Send, Loader2, Bot, User } from 'lucide-react';
import { cn } from '../../lib/utils/cn';
import { ChatMessage } from '../../types';

interface ChatPanelProps {
  messages: ChatMessage[];
  isLoading: boolean;
  onSend: (message: string) => void;
  disabled: boolean;
}

export function ChatPanel({ messages, isLoading, onSend, disabled }: ChatPanelProps) {
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const handleSend = () => {
    const trimmed = input.trim();
    if (!trimmed || isLoading || disabled) return;
    onSend(trimmed);
    setInput('');
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full gap-3 text-text-muted-2">
            <Bot size={40} strokeWidth={1.5} />
            <p className="text-sm text-text-muted-2">Selecciona un proyecto y envía un mensaje para empezar.</p>
          </div>
        )}

        {messages.map((msg) => (
          <MessageBubble key={msg.id} message={msg} />
        ))}

        {isLoading && (
          <div className="flex items-center gap-2 text-text-muted-2">
            <div className="w-7 h-7 rounded-full bg-accent/20 flex items-center justify-center flex-shrink-0">
              <Bot size={14} className="text-accent" />
            </div>
            <div className="flex gap-1">
              <span className="w-2 h-2 rounded-full bg-accent animate-bounce [animation-delay:0ms]" />
              <span className="w-2 h-2 rounded-full bg-accent animate-bounce [animation-delay:150ms]" />
              <span className="w-2 h-2 rounded-full bg-accent animate-bounce [animation-delay:300ms]" />
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      <div className="border-t border-border p-3">
        <div className="flex gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={disabled || isLoading}
            placeholder={disabled ? 'Selecciona un proyecto primero...' : 'Escribe un mensaje... (Enter para enviar)'}
            rows={2}
            className={cn(
              'flex-1 resize-none rounded-lg border px-3 py-2 text-sm',
              'bg-surface border-border text-text placeholder-text-faint',
              'focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent-33',
              'transition-colors duration-200',
              (disabled || isLoading) && 'opacity-50 cursor-not-allowed'
            )}
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() || isLoading || disabled}
            className={cn(
              'flex items-center justify-center w-10 h-10 rounded-lg self-end',
              'bg-accent text-text-strong transition-all duration-200',
              'hover:opacity-80 active:scale-95',
              (!input.trim() || isLoading || disabled) && 'opacity-50 cursor-not-allowed'
            )}
            aria-label="Enviar mensaje"
          >
            {isLoading ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Send size={16} />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

function MessageBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === 'user';

  return (
    <div
      className={cn(
        'flex items-start gap-2 animate-fade-in',
        isUser && 'flex-row-reverse'
      )}
    >
      <div
        className={cn(
          'w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5',
          isUser
            ? 'bg-accent text-text-strong'
            : 'bg-surface text-text-muted-2'
        )}
      >
        {isUser ? <User size={14} /> : <Bot size={14} />}
      </div>

      <div
        className={cn(
          'max-w-[75%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed',
          isUser
            ? 'bg-accent text-text-strong rounded-tr-sm'
            : 'bg-surface text-text rounded-tl-sm border border-border'
        )}
      >
        <p className="whitespace-pre-wrap">{message.content}</p>
        <p className={cn('text-xs mt-1', isUser ? 'text-text-strong/80' : 'text-text-faint')}>
          {message.timestamp.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}
        </p>
      </div>
    </div>
  );
}
