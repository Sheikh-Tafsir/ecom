import {useEffect, useRef, useState} from "react";
import {Bot, Check, Loader2, RotateCcw, Send, Sparkles, X} from "lucide-react";

import {Badge} from "@/components/ui/badge";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {cn} from "@/lib/utils";
import {CURRENCY_SYMBOL} from "@/utils/DisplayUtils";
import {useProductFilterChat} from "../hooks/useProductFilterChat";

const QUICK_PROMPTS = [
    "Top rated products in stock",
    `Under ${CURRENCY_SYMBOL}2000 cheapest first`,
    "Newest arrivals 4+ stars",
    "Reset all filters",
];

const ProductFilterChatbot = ({isOpen, onOpenChange, currentFilters, onApplyFilters}) => {
    const [inputValue, setInputValue] = useState("");
    const messagesEndRef = useRef(null);

    const {
        messages,
        isPending,
        autoApply,
        setAutoApply,
        sendMessage,
        clearConversation,
    } = useProductFilterChat({currentFilters, onApplyFilters});

    useEffect(() => {
        if (isOpen) {
            messagesEndRef.current?.scrollIntoView?.({behavior: "smooth"});
        }
    }, [messages, isOpen]);

    const handleSubmit = (e) => {
        e.preventDefault();
        const trimmed = inputValue.trim();
        if (!trimmed || isPending) return;
        sendMessage(trimmed);
        setInputValue("");
    };

    if (!isOpen) {
        return (
            <div className="fixed bottom-6 right-6 z-40">
                <Button
                    type="button"
                    onClick={() => onOpenChange(true)}
                    className="h-12 px-5 rounded-full bg-blue-600 hover:bg-blue-700 text-white shadow-xl shadow-blue-600/30 font-semibold gap-2 transition-all hover:scale-105 active:scale-95"
                    aria-label="Open AI Filter Assistant"
                >
                    <Sparkles className="h-4 w-4"/>
                    <span>AI Filter Assistant</span>
                </Button>
            </div>
        );
    }

    return (
        <aside
            aria-label="AI Filter Assistant"
            className="fixed bottom-6 right-6 z-50 w-[calc(100vw-2rem)] sm:w-[400px] max-h-[78vh] flex flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-200"
        >
            {/* Header */}
            <div className="px-4 py-3.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                        <Bot className="h-4 w-4 text-white"/>
                    </div>
                    <div className="min-w-0">
                        <h2 className="text-sm font-bold leading-tight truncate">AI Filter Assistant</h2>
                        <p className="text-[11px] text-blue-100 truncate">Natural language product filters</p>
                    </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                    <button
                        type="button"
                        onClick={() => setAutoApply((prev) => !prev)}
                        title="Automatically apply suggested filters to catalog"
                        className={cn(
                            "text-[11px] font-semibold px-2.5 py-1 rounded-full transition-colors border",
                            autoApply
                                ? "bg-white text-blue-700 border-white"
                                : "bg-blue-700/60 text-blue-100 border-blue-400/50 hover:bg-blue-700"
                        )}
                    >
                        {autoApply ? "Auto-apply: On" : "Auto-apply: Off"}
                    </button>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={clearConversation}
                        aria-label="Clear chat history"
                        className="h-8 w-8 text-white/90 hover:text-white hover:bg-white/15 rounded-lg"
                    >
                        <RotateCcw className="h-3.5 w-3.5"/>
                    </Button>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => onOpenChange(false)}
                        aria-label="Close AI Filter Assistant"
                        className="h-8 w-8 text-white/90 hover:text-white hover:bg-white/15 rounded-lg"
                    >
                        <X className="h-4 w-4"/>
                    </Button>
                </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/60 min-h-[240px] max-h-[44vh]">
                {messages.map((msg) => (
                    <div
                        key={msg.id}
                        className={cn(
                            "flex flex-col gap-1.5",
                            msg.role === "user" ? "items-end" : "items-start"
                        )}
                    >
                        <div
                            className={cn(
                                "max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm shadow-sm",
                                msg.role === "user"
                                    ? "bg-blue-600 text-white rounded-br-sm"
                                    : msg.isError
                                        ? "bg-rose-50 border border-rose-200 text-rose-800 rounded-bl-sm"
                                        : "bg-white border border-slate-200 text-slate-800 rounded-bl-sm"
                            )}
                        >
                            <p className="leading-relaxed whitespace-pre-wrap">{msg.content}</p>

                            {msg.role === "assistant" && msg.appliedLabels?.length > 0 && (
                                <div className="mt-2.5 flex flex-wrap gap-1.5">
                                    {msg.appliedLabels.map((label) => (
                                        <Badge
                                            key={label}
                                            variant="secondary"
                                            className="bg-blue-50 text-blue-700 border border-blue-100 text-[11px] font-semibold px-2 py-0.5"
                                        >
                                            {label}
                                        </Badge>
                                    ))}
                                </div>
                            )}

                            {msg.role === "assistant" && msg.filters && (
                                <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                                    <span className="text-[11px] font-medium text-slate-500">
                                        {msg.matchingCount} {msg.matchingCount === 1 ? "match" : "matches"}
                                        {" · "}
                                        {msg.usedAi ? "Gemini AI" : "Smart parser"}
                                    </span>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        onClick={() => onApplyFilters?.(msg.filters)}
                                        className="h-7 px-2.5 text-xs font-semibold border-blue-200 text-blue-700 hover:bg-blue-50"
                                    >
                                        <Check className="h-3 w-3 mr-1"/>
                                        Apply Filters
                                    </Button>
                                </div>
                            )}
                        </div>
                    </div>
                ))}

                {isPending && (
                    <div className="flex items-start">
                        <div className="bg-white border border-slate-200 rounded-2xl rounded-bl-sm px-3.5 py-2.5 text-xs text-slate-500 flex items-center gap-2 shadow-sm">
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600"/>
                            <span>Finding best catalog filters...</span>
                        </div>
                    </div>
                )}
                <div ref={messagesEndRef}/>
            </div>

            {/* Quick prompts */}
            <div className="px-3.5 py-2 border-t border-slate-100 bg-white flex flex-wrap gap-1.5">
                {QUICK_PROMPTS.map((prompt) => (
                    <button
                        key={prompt}
                        type="button"
                        disabled={isPending}
                        onClick={() => sendMessage(prompt)}
                        className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 transition-colors disabled:opacity-50"
                    >
                        {prompt}
                    </button>
                ))}
            </div>

            {/* Input form */}
            <form onSubmit={handleSubmit} className="p-3 border-t border-slate-100 bg-white flex items-center gap-2">
                <Input
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    placeholder="Ask for products, budget, rating..."
                    aria-label="Filter prompt"
                    disabled={isPending}
                    className="h-10 text-sm border-slate-200 focus:border-blue-400"
                />
                <Button
                    type="submit"
                    size="icon"
                    disabled={!inputValue.trim() || isPending}
                    aria-label="Send filter prompt"
                    className="h-10 w-10 shrink-0 bg-blue-600 hover:bg-blue-700 text-white"
                >
                    {isPending ? <Loader2 className="h-4 w-4 animate-spin"/> : <Send className="h-4 w-4"/>}
                </Button>
            </form>
        </aside>
    );
};

export default ProductFilterChatbot;
