import { motion } from 'motion/react';
import { portfolioConfig } from '../config/portfolioConfig';

export function AboutSection() {
  const { personal } = portfolioConfig;

  return (
    <section
      id="about"
      aria-labelledby="about-heading"
      className="border-b border-white/[0.06] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-14">
          {/* Editorial Biography Column */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-80px' }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6"
          >
            <p className="text-sm font-medium text-[#60A5FA]">About Me</p>
            <h2
              id="about-heading"
              className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl"
            >
              {personal.aboutHeading}
            </h2>
            <p className="mt-5 text-lg font-medium leading-relaxed text-[#E2E5EC]">
              {personal.aboutLead}
            </p>

            <div className="mt-6 space-y-4 text-[15px] leading-[1.7] text-[#9BA1AE]">
              {personal.aboutParagraphs.map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
            </div>
          </motion.div>

          {/* Engineering Focus Pillars (Hairline Grid, Zero Card-in-Card) */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-80px' }}
            transition={{ duration: 0.45, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col justify-center lg:col-span-6"
          >
            <div className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.08] sm:grid-cols-2">
              {personal.engineeringPillars.map((pillar, idx) => (
                <div key={pillar.title} className="bg-[#0D0F16] p-6">
                  <span className="font-mono text-xs text-[#60A5FA] tabular-nums">
                    0{idx + 1}
                  </span>
                  <h3 className="mt-3 font-display text-base font-semibold text-white">
                    {pillar.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#9BA1AE]">
                    {pillar.description}
                  </p>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
