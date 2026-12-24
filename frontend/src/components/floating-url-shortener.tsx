"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Link as LinkIcon, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useShorten } from "@/hooks/use-shorten";

export function FloatingUrlShortener() {
  const [isVisible, setIsVisible] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [url, setUrl] = useState("");
  const { shorten, isLoading } = useShorten();

  useEffect(() => {
    const handleScroll = () => setIsVisible(window.scrollY > 600);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await shorten(url)) setUrl("");
  };

  return (
    <AnimatePresence>
      {isVisible && !dismissed && (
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
                aria-label="Close"
                onClick={() => setDismissed(true)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-2">
              <Input
                type="text"
                inputMode="url"
                placeholder="Paste your URL here..."
                aria-label="Long URL"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="text-sm"
              />
              <Button type="submit" className="w-full text-sm" disabled={isLoading}>
                {isLoading ? "Shortening..." : "Shorten URL"}
              </Button>
            </form>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
