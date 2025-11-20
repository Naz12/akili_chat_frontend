"use client";

import * as React from "react";
import ReactMarkdown, { Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import { cn } from "@/lib/utils";
import { CodeBlock } from "@/components/CodeBlock";
import { visit } from "unist-util-visit";
import type { Root } from "mdast";

type Role = "user" | "assistant";

export type ChatMessage = {
  id: string;
  role: Role;
  content: string;
  quotedMessage?: {
    id: string;
    content: string;
    role: Role;
  };
};

// Custom remark plugin to unwrap code blocks from paragraphs
function remarkUnwrapCodeBlocks() {
  return (tree: Root) => {
    visit(tree, 'paragraph', (node, index, parent) => {
      if (parent && typeof index === 'number' && node.children.length === 1) {
        const child = node.children[0];
        // Check if it's a code block (not inline code) using type assertion
        if ((child as { type?: string; meta?: string }).type === 'code' && !(child as { meta?: string }).meta?.includes('inline')) {
          // Replace paragraph with code block
          parent.children[index] = child;
        }
      }
    });
  };
}

// --- Markdown custom renderers ---
const markdownComponents: Components = {
  // Handle code elements to prevent nesting issues
  code({
    inline,
    className,
    children,
    ...props
  }: React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> & {
    inline?: boolean;
  }) {
    const language = /language-(\w+)/.exec(className || "")?.[1];

    if (inline) {
      return (
        <code
          className="rounded-md bg-zinc-200 dark:bg-zinc-700 px-1.5 py-0.5 text-[13px] font-mono text-zinc-800 dark:text-zinc-100"
          {...props}
        >
          {children}
        </code>
      );
    }

    // For block code, return the CodeBlock component directly without wrapping
    return <CodeBlock code={String(children).trim()} language={language} />;
  },

  // Handle paragraph wrapping around code blocks
  p({ children, node }) {
    // Check if this paragraph contains ONLY a code block (not inline code)
    const childArray = React.Children.toArray(children);
    
    // If only one child and it's a code element or CodeBlock, unwrap the paragraph
    if (childArray.length === 1) {
      const child = childArray[0];
      if (React.isValidElement(child)) {
        // Check for CodeBlock component
        if (child.type === CodeBlock) return <>{children}</>;
        // Check for div with data-codeblock attribute
        const props = child.props as Record<string, unknown>;
        if (child.type === 'div' && props && typeof props === 'object' && 'data-codeblock' in props) {
          return <>{children}</>;
        }
        // Check for code element that's not inline (has language class)
        if (child.type === 'code' && props && typeof props.className === 'string' && props.className.includes('language-')) {
          return <>{children}</>;
        }
      }
    }
    
    // For normal text content, wrap in paragraph
    return <p>{children}</p>;
  },

  // Prevent <pre> inside <p> by unwrapping the pre content
  pre({ children }) {
    return <>{children}</>;
  },
};

// --- Chat bubble ---
export function ChatBubble({
  message,
  className,
  onReply,
}: {
  message: ChatMessage;
  className?: string;
  onReply?: (message: ChatMessage) => void;
}) {
  const isUser = message.role === "user";

  return (
    <div
      id={`msg-${message.id}`}
      className={cn(
        "flex w-full items-start gap-2 sm:gap-3 animate-fadeIn px-2 sm:px-4 py-2",
        isUser ? "justify-end" : "justify-start"
      )}
    >
        <div className={cn(
        "group flex flex-col gap-1 w-full",
        isUser ? "items-end" : "items-start"
      )}>
        {/* Quoted message bubble (only for user messages with quotes) */}
        {isUser && message.quotedMessage && (
          <div className="max-w-[85%] sm:max-w-[75%] mb-2 relative">
            <div className="text-responsive-xs text-muted-foreground mb-1 mr-2 text-right">
              Replying to {message.quotedMessage.role}
            </div>
            <div className="radius-lg border border-border/30 bg-muted/40 p-2 sm:p-3 text-responsive-sm relative elevation-xs break-words">
              {/* Arrow pointing to the quoted message */}
              <div className="absolute -bottom-2 right-4 w-0 h-0 border-l-6 border-r-6 border-t-6 border-l-transparent border-r-transparent border-t-muted/40"></div>
              <div className="prose prose-sm prose-zinc dark:prose-invert max-w-none">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm, remarkUnwrapCodeBlocks]}
                  rehypePlugins={[rehypeHighlight]}
                  components={markdownComponents}
                >
                  {message.quotedMessage.content}
                </ReactMarkdown>
              </div>
            </div>
          </div>
        )}

        {/* Main message bubble */}
        <div
          className={cn(
            "w-auto max-w-[85%] sm:max-w-[75%] radius-2xl px-3 py-2 sm:px-4 sm:py-3 text-responsive-sm leading-relaxed elevation-sm interactive transition-all duration-200 relative break-words",
            isUser
              ? "bg-white text-black radius-br-sm border border-gray-200 elevation-xs ml-auto"
              : "bg-card text-foreground radius-bl-sm border border-border/50 elevation-xs mr-auto",
            className
          )}
        >
          {/* Arrow pointing from quoted message to reply (only for replies) */}
          {isUser && message.quotedMessage && (
            <div className="absolute -top-2 right-4 w-0 h-0 border-l-6 border-r-6 border-b-6 border-l-transparent border-r-transparent border-b-white"></div>
          )}
          {isUser ? (
            <span className="whitespace-pre-wrap">{message.content}</span>
          ) : (
            <div className="prose prose-sm prose-zinc dark:prose-invert max-w-none">
              <ReactMarkdown
                remarkPlugins={[remarkGfm, remarkUnwrapCodeBlocks]}
                rehypePlugins={[rehypeHighlight]}
                components={markdownComponents}
              >
                {message.content}
              </ReactMarkdown>
            </div>
          )}
        </div>

        {/* Reply button (only assistant) */}
        {!isUser && onReply ? (
          <button
            type="button"
            onClick={() => onReply(message)}
            className="text-caption-md text-muted-foreground hover:underline opacity-0 group-hover:opacity-100 transition-opacity"
          >
            Reply
          </button>
        ) : null}
      </div>
    </div>
  );
}
