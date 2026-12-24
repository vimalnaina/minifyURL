"use client";

import { motion } from "framer-motion";
import { Link, Clipboard, BarChart } from "lucide-react";

const steps = [
  {
    icon: <Link className="h-12 w-12" />,
    title: "Paste Your URL",
    description: "Enter your long URL into the shortener form at the top of the page."
  },
  {
    icon: <Clipboard className="h-12 w-12" />,
    title: "Get Your Short Link",
    description: "Click the 'Shorten URL' button and instantly receive your shortened link."
  },
  {
    icon: <BarChart className="h-12 w-12" />,
    title: "Track & Analyze",
    description: "Sign in to see clicks, unique visitors, countries, referrers and devices for every link."
  }
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="py-20">
      <div className="container mx-auto px-4">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <motion.h2 
            className="text-3xl md:text-4xl font-bold mb-4"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
          >
            How It Works
          </motion.h2>
          <motion.p 
            className="text-xl text-muted-foreground"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: 0.2 }}
          >
            Simplify your links in just a few seconds
          </motion.p>
        </div>

        <div className="flex flex-col md:flex-row justify-between items-center gap-8 md:gap-4">
          {steps.map((step, index) => (
            <motion.div 
              key={index}
              className="flex flex-col items-center text-center max-w-xs"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: index * 0.2 }}
            >
              <div className="relative mb-6">
                <div className="absolute inset-0 bg-primary/10 rounded-full blur-xl transform scale-150" />
                <div className="relative bg-card border-2 border-primary/20 text-primary rounded-full p-6">
                  {step.icon}
                </div>
                
                {index < steps.length - 1 && (
                  <div className="hidden md:block absolute top-1/2 left-full w-full h-0.5 bg-gradient-to-r from-primary/50 to-transparent transform -translate-y-1/2" />
                )}
              </div>
              
              <h3 className="text-xl font-semibold mb-2">{step.title}</h3>
              <p className="text-muted-foreground">{step.description}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}