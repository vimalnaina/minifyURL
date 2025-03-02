"use client";

import { motion } from "framer-motion";
import { 
  BarChart3, 
  Globe, 
  Shield, 
  Zap, 
  Smartphone, 
  Layers 
} from "lucide-react";

const features = [
  {
    icon: <BarChart3 className="h-10 w-10" />,
    title: "Advanced Analytics",
    description: "Track clicks, geographic data, referrers, and more with our comprehensive analytics dashboard."
  },
  {
    icon: <Globe className="h-10 w-10" />,
    title: "Custom Domains",
    description: "Use your own branded domain for shortened links to increase trust and recognition."
  },
  {
    icon: <Shield className="h-10 w-10" />,
    title: "Secure Links",
    description: "All links are protected with HTTPS and scanned for malware to ensure safety."
  },
  {
    icon: <Zap className="h-10 w-10" />,
    title: "Lightning Fast",
    description: "Our global CDN ensures your shortened links load quickly from anywhere in the world."
  },
  {
    icon: <Smartphone className="h-10 w-10" />,
    title: "Mobile Optimized",
    description: "Create and manage your links on any device with our responsive design."
  },
  {
    icon: <Layers className="h-10 w-10" />,
    title: "Bulk Shortening",
    description: "Shorten multiple URLs at once with our bulk processing tool."
  }
];

export function FeaturesSection() {
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1
      }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.5 }
    }
  };

  return (
    <section id="features" className="py-20 bg-muted/30">
      <div className="container mx-auto px-4">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <motion.h2 
            className="text-3xl md:text-4xl font-bold mb-4"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
          >
            Powerful Features for Modern Link Management
          </motion.h2>
          <motion.p 
            className="text-xl text-muted-foreground"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: 0.2 }}
          >
            Everything you need to create, manage, and analyze your shortened URLs
          </motion.p>
        </div>

        <motion.div 
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8"
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
        >
          {features.map((feature, index) => (
            <motion.div 
              key={index}
              className="bg-card border rounded-xl p-6 hover:shadow-md transition-shadow"
              variants={itemVariants}
            >
              <div className="text-primary mb-4">{feature.icon}</div>
              <h3 className="text-xl font-semibold mb-2">{feature.title}</h3>
              <p className="text-muted-foreground">{feature.description}</p>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}