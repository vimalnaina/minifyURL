"use client";

import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";

export function CtaSection() {
  return (
    <section className="py-20 bg-primary text-primary-foreground">
      <div className="container mx-auto px-4">
        <motion.div 
          className="max-w-4xl mx-auto text-center"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
        >
          <h2 className="text-3xl md:text-4xl font-bold mb-6">Ready to Simplify Your Links?</h2>
          <p className="text-xl mb-8 opacity-90">Join thousands of marketers, content creators, and businesses who trust MinifyURL for their link management needs.</p>
          <div className="flex flex-col sm:flex-row justify-center gap-4">
            <Button size="lg" variant="secondary">Try for Free</Button>
            <Button size="lg" variant="outline" className="bg-transparent border-white hover:bg-white/10">
              Contact Sales
            </Button>
          </div>
        </motion.div>
      </div>
    </section>
  );
}