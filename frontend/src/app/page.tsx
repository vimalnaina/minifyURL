"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Copy, Link as LinkIcon } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import axiosInstance from "@/lib/axios_instance";

interface ShortenedURL {
  _id: string;
  short_url: string;
  long_url: string;
}

export default function Home() {
  const [url, setUrl] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [recentUrls, setRecentUrls] = useState<ShortenedURL[]>([]);
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url) return;

    setIsLoading(true);

    const data = new FormData();
    data.append("long_url", url);

    axiosInstance
      .post("/v1/shortUrl/create_short_url", data)
      .then((response) => {
        const data = response.data;
        setRecentUrls([data, ...recentUrls.slice(0, 4)]);
        setUrl("");
        toast({
          title: "URL shortened successfully!",
          description: "Your shortened URL is ready to use.",
        });
      })
      .catch(() => {
        toast({
          title: "Error shortening URL",
          description: "Please try again later.",
          variant: "destructive",
        });
      })
      .finally(() => {
        setIsLoading(false);
      });
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copied to clipboard!",
      description: "The URL has been copied to your clipboard.",
    });
  };

  return (
    <main className="min-h-screen bg-gradient-to-b from-background to-muted">
      <div className="container max-w-4xl mx-auto px-4 py-16">
        <div className="space-y-8">
          <div className="text-center space-y-4">
            <h1 className="text-4xl font-bold tracking-tight">MinifyURL</h1>
            <p className="text-muted-foreground text-lg">
              Transform your long URLs into short, shareable links
            </p>
          </div>

          <Card className="p-6">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="flex flex-col sm:flex-row gap-3">
                <Input
                  type="url"
                  placeholder="Enter your long URL here..."
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  className="flex-1"
                  required
                />
                <Button type="submit" disabled={isLoading}>
                  {isLoading ? "Shortening..." : "Shorten URL"}
                </Button>
              </div>
            </form>
          </Card>

          {recentUrls.length > 0 && (
            <div className="space-y-4">
              <h2 className="text-xl font-semibold">Recent URLs</h2>
              <div className="space-y-3">
                {recentUrls.map((item) => (
                  <Card
                    key={item._id}
                    className={cn(
                      "p-4 transition-all duration-300",
                      "hover:shadow-md"
                    )}
                  >
                    <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
                      <div className="space-y-1 flex-1 min-w-0">
                        <p className="text-sm text-muted-foreground truncate">
                          {item.long_url}
                        </p>
                        <div className="flex items-center gap-2">
                          <LinkIcon className="h-4 w-4 text-primary" />
                          <p className="font-medium truncate">
                            {process.env.NEXT_PUBLIC_DOMAIN_NAME}/{item.short_url}
                          </p>
                        </div>
                      </div>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => copyToClipboard(`${process.env.NEXT_PUBLIC_DOMAIN_NAME}/${item.short_url}`)}
                        className="shrink-0"
                      >
                        <Copy className="h-4 w-4 mr-2" />
                        Copy
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
