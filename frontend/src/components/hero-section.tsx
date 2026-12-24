"use client";

import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { UrlShortenerForm } from "@/components/url-shortener-form";

export function HeroSection({ isSignedIn = false }: { isSignedIn?: boolean }) {
  // Use state to store the background elements
  const [backgroundElements, setBackgroundElements] = useState<Array<{width: number, height: number, left: number, top: number}>>([]);
  
  // Generate background elements only on the client side
  useEffect(() => {
    const elements = Array.from({ length: 5 }, () => ({
      width: Math.random() * 300 + 100,
      height: Math.random() * 300 + 100,
      left: Math.random() * 100,
      top: Math.random() * 100,
    }));
    setBackgroundElements(elements);
  }, []);

  return (
    <section className="relative pt-32 pb-20 overflow-hidden">
      {/* Background gradient */}
      <div className="absolute inset-0 bg-gradient-to-b from-background to-background/50 pointer-events-none" />
      
      {/* Animated background elements - only rendered client-side */}
      <div className="absolute inset-0 overflow-hidden">
        {backgroundElements.map((element, i) => (
          <motion.div
            key={i}
            className="absolute rounded-full bg-primary/5 dark:bg-primary/10"
            style={{
              width: `${element.width}px`,
              height: `${element.height}px`,
              left: `${element.left}%`,
              top: `${element.top}%`,
            }}
            initial={{ scale: 0, opacity: 0 }}
            animate={{ 
              scale: [0, 1.2, 1],
              opacity: [0, 0.3, 0.2],
            }}
            transition={{ 
              duration: 10,
              repeat: Infinity,
              repeatType: "reverse",
              delay: i * 2,
            }}
          />
        ))}
      </div>

      <div className="container mx-auto px-4 relative z-10">
        <div className="text-center max-w-3xl mx-auto mb-12">
          <motion.h1
            className="text-4xl md:text-5xl lg:text-6xl font-bold mb-6 bg-clip-text text-transparent bg-gradient-to-r from-primary to-primary/70"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            Shorten Your URLs, Expand Your Reach
          </motion.h1>
          
          <motion.p
            className="text-xl text-muted-foreground mb-8"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
          >
            Transform long, unwieldy links into clean, memorable URLs that drive more clicks and improve user experience.
          </motion.p>
          
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.4 }}
          >
            <UrlShortenerForm isSignedIn={isSignedIn} />
          </motion.div>
        </div>
        
        {/* <motion.div
          className="flex flex-wrap justify-center gap-8 text-center mt-16"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.6 }}
        >
          <div className="flex flex-col items-center">
            <span className="text-3xl font-bold text-primary mb-2">10M+</span>
            <span className="text-muted-foreground">Links Shortened</span>
          </div>
          <div className="flex flex-col items-center">
            <span className="text-3xl font-bold text-primary mb-2">5K+</span>
            <span className="text-muted-foreground">Active Users</span>
          </div>
          <div className="flex flex-col items-center">
            <span className="text-3xl font-bold text-primary mb-2">99.9%</span>
            <span className="text-muted-foreground">Uptime</span>
          </div>
        </motion.div> */}
      </div>
    </section>
  );
}