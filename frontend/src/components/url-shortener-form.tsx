"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Copy, Link as LinkIcon, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import axiosInstance from "@/lib/axios_instance";
import useLocalStorage from "@/hooks/useLocalStorage";

interface ShortenedURL {
  _id: string;
  short_url: string;
  long_url: string;
  copied: boolean;
}

export function UrlShortenerForm() {
  const [url, setUrl] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [listValue, setListValue] = useLocalStorage<ShortenedURL[]>(
    "recentUrls",
    []
  );

  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!url) {
      toast({
        title: "Please enter a URL",
        description: "You need to provide a URL to shorten.",
        variant: "destructive",
      });
      return;
    }

    // Validate URL
    try {
      new URL(url);
    } catch {
      toast({
        title: "Invalid URL",
        description: "Please enter a valid URL including http:// or https://",
        variant: "destructive",
      });
      return;
    }

    if (listValue.length > 5) {
      toast({
        title: "Url limit exceeded",
        description: "Please sign up/login to generate unlimited short urls.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);

    const data = new FormData();
    data.append("long_url", url);

    axiosInstance
      .post("/v1/shortUrl/create_short_url", data)
      .then((response) => {
        const data = response.data;
        setListValue([...listValue, data]);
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

  const copyToClipboard = (item: ShortenedURL, url: string) => {
    navigator.clipboard.writeText(url);
    item.copied = true;

    toast({
      title: "Copied to clipboard!",
      description: "The shortened URL has been copied to your clipboard.",
    });

    setTimeout(() => item.copied = false, 2000);
  };

  return (
    <div className="w-full max-w-3xl mx-auto">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-grow">
            <Input
              type="text"
              placeholder="Enter your long URL here..."
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="pr-10 h-12"
            />
            <LinkIcon className="absolute right-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-5 w-5" />
          </div>
          <Button type="submit" className="h-12 px-8" disabled={isLoading}>
            {isLoading ? "Shortening..." : "Shorten URL"}
          </Button>
        </div>
      </form>

      {listValue.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mt-6 p-4 border rounded-lg bg-card"
        >
          <div className="space-y-4">
            <h2 className="text-xl font-semibold">Recent URLs</h2>
            <div className="space-y-3">
              {listValue.map((item) => (
                <div
                  key={item._id}
                  className="flex flex-col sm:flex-row justify-between gap-4"
                >
                  <div className="flex-grow items-start justify-start">
                    <p className="text-sm text-muted-foreground mb-1">
                      Your shortened URL
                    </p>
                    <p className="text-lg font-medium text-primary">
                      {process.env.NEXT_PUBLIC_DOMAIN_NAME}/{item.short_url}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="min-w-[100px]"
                    onClick={() =>
                      copyToClipboard(
                        item,
                        `${process.env.NEXT_PUBLIC_DOMAIN_NAME}/${item.short_url}`
                      )
                    }
                  >
                    {item.copied ? (
                      <>
                        <Check className="mr-2 h-4 w-4" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="mr-2 h-4 w-4" />
                        Copy
                      </>
                    )}
                  </Button>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
