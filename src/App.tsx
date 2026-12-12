import { useCallback, useEffect, useState } from 'react';
import { CampusConnectApp } from './apps/campusconnect/frontend/CampusConnectApp';
import { DevPulseApp } from './apps/devpulse/frontend/DevPulseApp';
import { JobFlowApp } from './apps/jobflow/frontend/JobFlowApp';
import { AboutSection } from './components/AboutSection';
import { ContactSection } from './components/ContactSection';
import { Footer } from './components/Footer';
import { HeroSection } from './components/HeroSection';
import { Navbar } from './components/Navbar';
import { PhilosophySection } from './components/PhilosophySection';
import { ProjectDetailPage } from './components/ProjectDetailPage';
import { ProjectsSection } from './components/ProjectsSection';
import { ResumeSection } from './components/ResumeSection';
import { EngineeringLabSection } from './components/security-lab/EngineeringLabSection';
import { SkillsSection } from './components/SkillsSection';
import { WhatsAppFloatingButton } from './components/WhatsAppFloatingButton';
import { portfolioConfig } from './config/portfolioConfig';
import { testFirestoreConnection } from './lib/firebase';

type AppRoute =
  | { view: 'portfolio' }
  | { view: 'demo'; slug: string }
  | { view: 'case-study'; slug: string };

function parseRouteFromPath(pathname: string): AppRoute {
  const demoMatch = pathname.match(/^\/projects\/([a-z0-9-]+)\/?$/i);
  if (demoMatch) {
    const slug = demoMatch[1].toLowerCase();
    if (portfolioConfig.projects.some((p) => p.slug === slug)) {
      return { view: 'demo', slug };
    }
  }

  const caseStudyMatch = pathname.match(/^\/case-studies\/([a-z0-9-]+)\/?$/i);
  if (caseStudyMatch) {
    const slug = caseStudyMatch[1].toLowerCase();
    if (portfolioConfig.projects.some((p) => p.slug === slug)) {
      return { view: 'case-study', slug };
    }
  }

  return { view: 'portfolio' };
}

const SECTION_IDS = [
  'home',
  'about',
  'projects',
  'engineering-lab',
  'skills',
  'philosophy',
  'resume',
  'contact',
];

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window !== 'undefined' ? parseRouteFromPath(window.location.pathname) : { view: 'portfolio' },
  );
  const [activeSection, setActiveSection] = useState<string>('home');

  useEffect(() => {
    void testFirestoreConnection();
  }, []);

  // Sync browser back/forward History navigation
  useEffect(() => {
    const onPopState = () => {
      setRoute(parseRouteFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Update document title dynamically per view
  useEffect(() => {
    if (route.view === 'demo') {
      const project = portfolioConfig.projects.find((p) => p.slug === route.slug);
      if (project) {
        document.title = `${project.name} Live Demo — ${portfolioConfig.personal.name}`;
        return;
      }
    }
    if (route.view === 'case-study') {
      const project = portfolioConfig.projects.find((p) => p.slug === route.slug);
      if (project) {
        document.title = `${project.name} Architecture — ${portfolioConfig.personal.name}`;
        return;
      }
    }
    document.title = `${portfolioConfig.personal.name} — ${portfolioConfig.personal.role} Portfolio`;
  }, [route]);

  // Track visible section while scrolling on main portfolio view
  useEffect(() => {
    if (route.view !== 'portfolio') return;
    const observers: IntersectionObserver[] = [];

    for (const id of SECTION_IDS) {
      const el = document.getElementById(id);
      if (!el) continue;
      const observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              setActiveSection(id === 'philosophy' ? 'skills' : id);
            }
          }
        },
        { rootMargin: '-35% 0px -55% 0px' },
      );
      observer.observe(el);
      observers.push(observer);
    }

    return () => {
      for (const observer of observers) observer.disconnect();
    };
  }, [route.view]);

  const navigateToSection = useCallback(
    (sectionId: string) => {
      if (route.view !== 'portfolio') {
        window.history.pushState({}, '', `/#${sectionId}`);
        setRoute({ view: 'portfolio' });
        requestAnimationFrame(() => {
          setTimeout(() => {
            const target = document.getElementById(sectionId);
            if (target) {
              target.scrollIntoView({ behavior: 'smooth', block: 'start' });
            } else {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
          }, 40);
        });
        return;
      }

      if (sectionId === 'home') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        setActiveSection('home');
        return;
      }

      const target = document.getElementById(sectionId);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setActiveSection(sectionId);
      }
    },
    [route.view],
  );

  const openProjectDetail = useCallback((slug: string) => {
    window.history.pushState({}, '', `/case-studies/${slug}`);
    setRoute({ view: 'case-study', slug });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openLiveDemo = useCallback((slug: string) => {
    window.history.pushState({}, '', `/projects/${slug}`);
    setRoute({ view: 'demo', slug });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Full-screen live interactive applications at /projects/:slug
  if (route.view === 'demo') {
    const backToPortfolio = () => navigateToSection('projects');
    const viewCaseStudy = () => openProjectDetail(route.slug);

    if (route.slug === 'jobflow') {
      return <JobFlowApp onBackToPortfolio={backToPortfolio} onViewCaseStudy={viewCaseStudy} />;
    }
    if (route.slug === 'devpulse') {
      return <DevPulseApp onBackToPortfolio={backToPortfolio} onViewCaseStudy={viewCaseStudy} />;
    }
    if (route.slug === 'campusconnect') {
      return (
        <CampusConnectApp onBackToPortfolio={backToPortfolio} onViewCaseStudy={viewCaseStudy} />
      );
    }
  }

  const activeCaseStudy =
    route.view === 'case-study'
      ? portfolioConfig.projects.find((p) => p.slug === route.slug) || null
      : null;

  return (
    <div className="min-h-screen bg-[#090A0F] text-[#EDEDEF]">
      <Navbar
        activeSection={activeSection}
        isProjectView={Boolean(activeCaseStudy)}
        onNavigateSection={navigateToSection}
      />

      <main>
        {activeCaseStudy ? (
          <ProjectDetailPage
            project={activeCaseStudy}
            onBack={() => navigateToSection('projects')}
            onSelectProject={openProjectDetail}
            onOpenLiveDemo={openLiveDemo}
          />
        ) : (
          <>
            <HeroSection
              onExploreWork={() => navigateToSection('projects')}
              onLetsTalk={() => navigateToSection('contact')}
            />
            <AboutSection />
            <ProjectsSection
              onSelectProject={openProjectDetail}
              onOpenLiveDemo={openLiveDemo}
            />
            <EngineeringLabSection />
            <SkillsSection />
            <PhilosophySection />
            <ResumeSection />
            <ContactSection />
          </>
        )}
      </main>

      <Footer />
      <WhatsAppFloatingButton />
    </div>
  );
}
