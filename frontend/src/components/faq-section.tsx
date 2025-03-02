"use client";

import { motion } from "framer-motion";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const faqs = [
  {
    question: "How long do shortened links last?",
    answer: "Our shortened links never expire on paid plans. On the free plan, links remain active for 30 days after creation."
  },
  {
    question: "Can I customize my shortened URLs?",
    answer: "Yes! Pro and Enterprise plans allow you to create custom branded links using your own domain name, as well as custom back-halves for your links."
  },
  {
    question: "Is there an API available?",
    answer: "Yes, we offer a comprehensive API for Enterprise customers that allows you to integrate our URL shortening service directly into your applications."
  },
  {
    question: "Are the shortened links secure?",
    answer: "Absolutely. All shortened links are served over HTTPS, and we scan all destination URLs for malware and phishing attempts to protect your users."
  },
  {
    question: "What analytics do you provide?",
    answer: "Our analytics include click counts, geographic data, referrer information, device types, and time-based analytics. Pro and Enterprise plans offer more detailed insights."
  },
  {
    question: "Can I transfer my account to someone else?",
    answer: "Enterprise accounts can transfer ownership and manage team permissions. Please contact our support team for assistance with account transfers."
  }
];

export function FaqSection() {
  return (
    <section id="faq" className="py-20">
      <div className="container mx-auto px-4">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <motion.h2 
            className="text-3xl md:text-4xl font-bold mb-4"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
          >
            Frequently Asked Questions
          </motion.h2>
          <motion.p 
            className="text-xl text-muted-foreground"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: 0.2 }}
          >
            Find answers to common questions about our service
          </motion.p>
        </div>

        <motion.div 
          className="max-w-3xl mx-auto"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.3 }}
        >
          <Accordion type="single" collapsible className="w-full">
            {faqs.map((faq, index) => (
              <AccordionItem key={index} value={`item-${index}`}>
                <AccordionTrigger className="text-left">{faq.question}</AccordionTrigger>
                <AccordionContent>{faq.answer}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </motion.div>
      </div>
    </section>
  );
}