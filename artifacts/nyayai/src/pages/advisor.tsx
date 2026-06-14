import { useState, useRef, useEffect } from "react";
import { Send, AlertTriangle, ShieldAlert, CheckCircle, Scale, BookOpen, ChevronRight, User, Loader2 } from "lucide-react";
import { useSendChatMessage } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ChatResponse, ChatMessageInputLanguage } from "@workspace/api-client-react/src/generated/api.schemas";

export default function Advisor() {
  const [query, setQuery] = useState("");
  const [language, setLanguage] = useState<ChatMessageInputLanguage>("english");
  const [messages, setMessages] = useState<Array<{ role: "user" | "assistant", content: string, response?: ChatResponse }>>([]);
  const scrollRef = useRef<HTMLDivElement>(null);

  const sendChat = useSendChatMessage();

  const handleSend = (text: string) => {
    if (!text.trim() || sendChat.isPending) return;

    setMessages((prev) => [...prev, { role: "user", content: text }]);
    setQuery("");

    sendChat.mutate({ data: { query: text, language } }, {
      onSuccess: (data) => {
        setMessages((prev) => [...prev, { role: "assistant", content: data.explanation, response: data }]);
      }
    });
  };

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, sendChat.isPending]);

  const chips = [
    "Amazon ne refund nahi diya",
    "How to file FIR",
    "Landlord deposit nahi de raha",
    "Cybercrime complaint kaise kare"
  ];

  return (
    <div className="flex flex-col h-full relative">
      <div className="bg-destructive/10 border-b border-destructive/20 p-2 text-center text-xs text-destructive flex items-center justify-center gap-2">
        <AlertTriangle className="w-3 h-3" />
        This platform provides legal guidance for informational purposes only. It does not replace professional legal advice.
      </div>

      <div className="flex-1 overflow-hidden flex flex-col max-w-4xl mx-auto w-full p-4 gap-4">
        <ScrollArea className="flex-1 pr-4" ref={scrollRef}>
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center space-y-6 mt-20">
              <div className="w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center">
                <Scale className="w-8 h-8 text-primary" />
              </div>
              <div className="max-w-md">
                <h2 className="text-2xl font-bold mb-2">AI Legal Advisor</h2>
                <p className="text-muted-foreground">Describe your legal situation in English, Hindi, or Hinglish, and I will provide references, explanations, and actionable steps.</p>
              </div>
              <div className="flex flex-wrap justify-center gap-2 mt-8">
                {chips.map((chip, i) => (
                  <Badge 
                    key={i} 
                    variant="outline" 
                    className="cursor-pointer hover:bg-primary/10 hover:text-primary transition-colors py-1.5 px-3 text-sm font-normal"
                    onClick={() => handleSend(chip)}
                  >
                    {chip}
                  </Badge>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-6 pb-6">
              {messages.map((msg, i) => (
                <div key={i} className={`flex flex-col ${msg.role === "user" ? "items-end" : "items-start"}`}>
                  <div className={`flex items-center gap-2 mb-1 px-1 ${msg.role === "user" ? "flex-row-reverse" : "flex-row"}`}>
                    <div className="w-6 h-6 rounded-full bg-muted flex items-center justify-center">
                      {msg.role === "user" ? <User className="w-3 h-3" /> : <Scale className="w-3 h-3 text-primary" />}
                    </div>
                    <span className="text-xs text-muted-foreground">{msg.role === "user" ? "You" : "NyayAI"}</span>
                  </div>
                  
                  {msg.role === "user" ? (
                    <div className="bg-primary text-primary-foreground rounded-2xl rounded-tr-sm px-4 py-3 max-w-[85%] text-sm">
                      {msg.content}
                    </div>
                  ) : (
                    <Card className="w-full max-w-[90%] bg-card/50 border-border/50">
                      <CardContent className="p-5 space-y-6">
                        {msg.response && (
                          <div className="flex justify-between items-start mb-4">
                            <Badge variant="outline" className="bg-background">
                              {msg.response.category}
                            </Badge>
                            <div className="flex items-center gap-2 text-xs">
                              <span className="text-muted-foreground">Confidence:</span>
                              <Badge 
                                className={`
                                  ${msg.response.confidence === 'high' ? 'bg-green-500/20 text-green-500 hover:bg-green-500/20' : ''}
                                  ${msg.response.confidence === 'medium' ? 'bg-yellow-500/20 text-yellow-500 hover:bg-yellow-500/20' : ''}
                                  ${msg.response.confidence === 'low' ? 'bg-red-500/20 text-red-500 hover:bg-red-500/20' : ''}
                                `}
                              >
                                {msg.response.confidence.toUpperCase()}
                              </Badge>
                            </div>
                          </div>
                        )}
                        
                        <div>
                          <h4 className="text-sm font-bold flex items-center gap-2 mb-2 text-foreground">
                            <BookOpen className="w-4 h-4 text-primary" /> Explanation
                          </h4>
                          <p className="text-sm text-muted-foreground leading-relaxed">
                            {msg.content}
                          </p>
                        </div>

                        {msg.response && msg.response.legalReferences.length > 0 && (
                          <div>
                            <h4 className="text-sm font-bold flex items-center gap-2 mb-3 text-foreground">
                              <Scale className="w-4 h-4 text-primary" /> Legal References
                            </h4>
                            <div className="grid gap-2">
                              {msg.response.legalReferences.map((ref, idx) => (
                                <div key={idx} className="bg-background border border-border/50 rounded-lg p-3">
                                  <div className="flex items-center gap-2 mb-1">
                                    <Badge variant="secondary" className="text-xs">{ref.section}</Badge>
                                    <span className="font-semibold text-sm">{ref.title}</span>
                                  </div>
                                  <p className="text-xs text-muted-foreground mt-1">{ref.description}</p>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {msg.response && msg.response.actionPlan.length > 0 && (
                          <div>
                            <h4 className="text-sm font-bold flex items-center gap-2 mb-3 text-foreground">
                              <CheckCircle className="w-4 h-4 text-primary" /> Action Plan
                            </h4>
                            <div className="space-y-3">
                              {msg.response.actionPlan.map((step, idx) => (
                                <div key={idx} className="flex gap-3">
                                  <div className="w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                                    {step.step}
                                  </div>
                                  <div>
                                    <h5 className="text-sm font-semibold">{step.action}</h5>
                                    <p className="text-xs text-muted-foreground mt-0.5">{step.detail}</p>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  )}
                </div>
              ))}

              {sendChat.isPending && (
                <div className="flex flex-col items-start">
                  <div className="flex items-center gap-2 mb-1 px-1">
                    <div className="w-6 h-6 rounded-full bg-muted flex items-center justify-center">
                      <Scale className="w-3 h-3 text-primary" />
                    </div>
                    <span className="text-xs text-muted-foreground">NyayAI</span>
                  </div>
                  <div className="bg-card/50 border border-border/50 rounded-2xl rounded-tl-sm px-4 py-3 flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-primary" />
                    <span className="text-sm text-muted-foreground animate-pulse">Analyzing legal issue...</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </ScrollArea>

        <div className="mt-auto">
          <div className="relative border border-border bg-card rounded-xl shadow-sm focus-within:ring-1 focus-within:ring-primary overflow-hidden">
            <Textarea 
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend(query);
                }
              }}
              placeholder="Describe your legal issue..."
              className="min-h-[60px] max-h-[200px] border-0 focus-visible:ring-0 resize-none rounded-none bg-transparent p-4 pb-12"
            />
            <div className="absolute bottom-2 left-2 right-2 flex justify-between items-center">
              <div className="flex items-center gap-2">
                <select 
                  className="bg-muted text-xs px-2 py-1 rounded border-0 text-muted-foreground focus:ring-0 outline-none"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as any)}
                >
                  <option value="english">English</option>
                  <option value="hindi">Hindi</option>
                  <option value="hinglish">Hinglish</option>
                </select>
              </div>
              <Button 
                size="icon" 
                className="w-8 h-8 rounded-lg" 
                onClick={() => handleSend(query)}
                disabled={!query.trim() || sendChat.isPending}
              >
                <Send className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
