"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Link as LinkIcon, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import axiosInstance from "@/lib/axios_instance";
import useLocalStorage from "@/hooks/useLocalStorage";

interface ShortenedURL {
  _id: string;
  short_url: string;
  long_url: string;
}

export function FloatingUrlShortener() {
  const [isVisible, setIsVisible] = useState(false);
  const [url, setUrl] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [listValue, setListValue] = useLocalStorage<ShortenedURL[]>("recentUrls", []);
  const { toast } = useToast();

  useEffect(() => {
    const handleScroll = () => {
      // Show the floating shortener after scrolling down a bit
      if (window.scrollY > 600) {
        setIsVisible(true);
      } else {
        setIsVisible(false);
      }
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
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

    if(listValue.length > 5) {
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
        setUrl("");
        const data = response.data;
        setListValue([...listValue, data])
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

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          className="fixed bottom-6 right-6 z-50"
          initial={{ opacity: 0, y: 50, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 50, scale: 0.9 }}
          transition={{ duration: 0.3 }}
        >
          <div className="bg-card shadow-lg rounded-lg border p-4 w-80">
            <div className="flex justify-between items-center mb-3">
              <div className="flex items-center space-x-2">
                <LinkIcon className="h-4 w-4 text-primary" />
                <span className="font-medium">Quick Shortener</span>
              </div>
              <Button 
                variant="ghost" 
                size="icon" 
                className="h-6 w-6" 
                onClick={() => setIsVisible(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            
            <form onSubmit={handleSubmit} className="space-y-2">
              <Input
                type="text"
                placeholder="Paste your URL here..."
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="text-sm"
              />
              <Button 
                type="submit" 
                className="w-full text-sm"
                disabled={isLoading}
              >
                {isLoading ? "Shortening..." : "Shorten URL"}
              </Button>
            </form>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}