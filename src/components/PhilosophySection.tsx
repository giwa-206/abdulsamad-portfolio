import { Check } from 'lucide-react';
import { useState } from 'react';
import { portfolioConfig } from '../config/portfolioConfig';

export function PhilosophySection() {
  const { philosophy } = portfolioConfig;
  const [activeIndex, setActiveIndex] = useState(0);
  const currentStep = philosophy.steps[activeIndex];

  return (
    <section
      id="philosophy"
      aria-labelledby="philosophy-heading"
      className="border-b border-white/[0.06] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-[#60A5FA]">Engineering Philosophy</p>
          <h2
            id="philosophy-heading"
            className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl"
          >
            {philosophy.heading}
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-[#9BA1AE]">
            {philosophy.subheading}
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          {/* Interactive 6-step Timeline List */}
          <div
            role="tablist"
            aria-label="Engineering workflow steps"
            className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:col-span-7 lg:grid-cols-1"
          >
            {philosophy.steps.map((step, index) => {
              const selected = activeIndex === index;
              return (
                <button
                  key={step.number}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveIndex(index)}
                  className={`flex items-start gap-4 rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#3B82F6]/60 bg-[#121827] text-white'
                      : 'border-white/[0.07] bg-[#0D0F16] text-[#9BA1AE] hover:border-white/[0.15] hover:text-white'
                  }`}
                >
                  <span
                    className={`font-mono text-sm font-semibold tabular-nums mt-0.5 ${
                      selected ? 'text-[#60A5FA]' : 'text-[#6B7280]'
                    }`}
                  >
                    {step.number}.
                  </span>
                  <div className="min-w-0">
                    <span className="block font-display text-base font-semibold text-white">
                      {step.title}
                    </span>
                    <span className="mt-1 block text-xs leading-relaxed text-[#9BA1AE]">
                      {step.summary}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Step Detail Card */}
          <div className="rounded-xl border border-white/[0.08] bg-[#0D0F16] p-6 sm:p-8 lg:sticky lg:top-24 lg:col-span-5">
            <div className="flex items-center justify-between pb-4 border-b border-white/[0.07]">
              <span className="font-mono text-xs text-[#60A5FA] tabular-nums">
                Step {currentStep.number} of 0{philosophy.steps.length}
              </span>
              <span className="text-xs text-[#7D8596]">Development Approach</span>
            </div>

            <h3 className="mt-5 font-display text-2xl font-bold text-white">
              {currentStep.number}. {currentStep.title}
            </h3>

            <p className="mt-3 text-[15px] leading-relaxed text-[#B2B8C5]">
              {currentStep.summary}
            </p>

            <div className="mt-6 pt-6 border-t border-white/[0.07]">
              <p className="text-xs font-medium text-[#9BA1AE]">In Practice</p>
              <ul className="mt-4 space-y-3">
                {currentStep.practices.map((practice) => (
                  <li key={practice} className="flex items-start gap-3 text-sm text-[#DCE0E8]">
                    <Check
                      className="mt-0.5 h-4 w-4 shrink-0 text-[#60A5FA]"
                      aria-hidden="true"
                    />
                    <span>{practice}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
