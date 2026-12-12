import { useState } from 'react';
import { portfolioConfig, type SkillItem } from '../config/portfolioConfig';

type CategoryFilter = 'All' | 'Backend' | 'Frontend' | 'Tools';

const CATEGORIES: CategoryFilter[] = ['All', 'Backend', 'Frontend', 'Tools'];

export function SkillsSection() {
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('All');

  const visibleSkills: SkillItem[] =
    selectedCategory === 'All'
      ? portfolioConfig.skills
      : portfolioConfig.skills.filter((s) => s.category === selectedCategory);

  return (
    <section
      id="skills"
      aria-labelledby="skills-heading"
      className="border-b border-white/[0.06] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-[#60A5FA]">Technical Skills</p>
            <h2
              id="skills-heading"
              className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl"
            >
              Tools & Technologies I Work With Daily.
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-[#9BA1AE]">
              Organized across backend services, relational databases, modern frontend engineering,
              and developer workflow tools.
            </p>
          </div>

          {/* Interactive Category Segmented Filter */}
          <div
            role="tablist"
            aria-label="Filter technical skills by category"
            className="inline-flex items-center gap-1 self-start rounded-lg border border-white/[0.08] bg-[#0D0F16] p-1 md:self-auto"
          >
            {CATEGORIES.map((category) => {
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(category)}
                  className={`min-h-[36px] rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#2563EB] text-white'
                      : 'text-[#9BA1AE] hover:text-white'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>
        </div>

        {/* Grouped view for "All" or filtered grid */}
        {selectedCategory === 'All' ? (
          <div className="mt-12 space-y-10">
            {(['Backend', 'Frontend', 'Tools'] as const).map((groupName) => {
              const groupSkills = portfolioConfig.skills.filter((s) => s.category === groupName);
              return (
                <div key={groupName}>
                  <div className="flex items-center justify-between pb-3 border-b border-white/[0.07]">
                    <h3 className="font-display text-lg font-semibold text-white">{groupName}</h3>
                    <span className="font-mono text-xs text-[#7D8596] tabular-nums">
                      {groupSkills.length} technologies
                    </span>
                  </div>
                  <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {groupSkills.map((skill) => (
                      <div
                        key={skill.name}
                        className="rounded-xl border border-white/[0.08] bg-[#0D0F16] p-5 transition-colors hover:border-[#3B82F6]/40 hover:bg-[#111521]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="font-display text-base font-semibold text-white">
                            {skill.name}
                          </h4>
                          <span className="font-mono text-[11px] text-[#7D8596]">
                            {skill.category}
                          </span>
                        </div>
                        <p className="mt-2.5 text-sm leading-relaxed text-[#9BA1AE]">
                          {skill.focus}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visibleSkills.map((skill) => (
              <div
                key={skill.name}
                className="rounded-xl border border-white/[0.08] bg-[#0D0F16] p-5 transition-colors hover:border-[#3B82F6]/40 hover:bg-[#111521]"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-semibold text-white">{skill.name}</h3>
                  <span className="font-mono text-[11px] text-[#60A5FA]">{skill.category}</span>
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-[#9BA1AE]">{skill.focus}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
