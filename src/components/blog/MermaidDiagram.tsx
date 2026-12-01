import { useEffect, useId, useRef, useState } from 'react';
import mermaid from 'mermaid';

interface MermaidDiagramProps {
  chart: string;
  label?: string;
}

const lightThemeVariables = {
  primaryColor: '#ECFDF5',
  primaryTextColor: '#064E3B',
  primaryBorderColor: '#10B981',
  secondaryColor: '#F1F5F9',
  secondaryTextColor: '#1E293B',
  secondaryBorderColor: '#E2E8F0',
  tertiaryColor: '#CFFAFE',
  tertiaryTextColor: '#164E63',
  tertiaryBorderColor: '#06B6D4',
  lineColor: '#64748B',
  textColor: '#1E293B',
  mainBkg: '#ECFDF5',
  nodeBorder: '#10B981',
  clusterBkg: '#F8FAFC',
  clusterBorder: '#CBD5E1',
  titleColor: '#0F172A',
  edgeLabelBackground: '#FFFFFF',
  background: '#FFFFFF',
};

const darkThemeVariables = {
  primaryColor: '#064E3B',
  primaryTextColor: '#ECFDF5',
  primaryBorderColor: '#34D399',
  secondaryColor: '#1E293B',
  secondaryTextColor: '#F1F5F9',
  secondaryBorderColor: '#334155',
  tertiaryColor: '#164E63',
  tertiaryTextColor: '#CFFAFE',
  tertiaryBorderColor: '#06B6D4',
  lineColor: '#94A3B8',
  textColor: '#F1F5F9',
  mainBkg: '#064E3B',
  nodeBorder: '#34D399',
  clusterBkg: '#0F172A',
  clusterBorder: '#334155',
  titleColor: '#F1F5F9',
  edgeLabelBackground: '#1E293B',
  background: '#0F172A',
};

function isDarkMode(): boolean {
  return document.documentElement.classList.contains('dark');
}

export default function MermaidDiagram({
  chart,
  label = 'Wedding-AI architecture diagram',
}: MermaidDiagramProps) {
  const reactId = useId().replace(/:/g, '');
  const containerRef = useRef<HTMLDivElement>(null);
  const [dark, setDark] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDark(isDarkMode());

    const observer = new MutationObserver(() => {
      setDark(isDarkMode());
    });

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function renderDiagram() {
      if (!containerRef.current) return;

      const definition = chart.trim();
      if (!definition) return;

      try {
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          theme: 'base',
          themeVariables: dark ? darkThemeVariables : lightThemeVariables,
          flowchart: {
            curve: 'basis',
            padding: 12,
            htmlLabels: true,
          },
        });

        const renderId = `mermaid-${reactId}-${dark ? 'dark' : 'light'}`;
        const { svg } = await mermaid.render(renderId, definition);
        if (cancelled || !containerRef.current) return;

        containerRef.current.innerHTML = svg;
        const svgEl = containerRef.current.querySelector('svg');
        if (svgEl) {
          svgEl.setAttribute('role', 'img');
          svgEl.setAttribute('aria-label', label);
          svgEl.removeAttribute('height');
          svgEl.style.maxWidth = '100%';
          svgEl.style.height = 'auto';
        }
        setError(null);
      } catch (err) {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : 'Failed to render diagram';
        setError(message);
        if (containerRef.current) {
          containerRef.current.innerHTML = '';
        }
      }
    }

    void renderDiagram();

    return () => {
      cancelled = true;
    };
  }, [chart, dark, label, reactId]);

  return (
    <figure
      className="my-8 rounded-xl border border-secondary-200 dark:border-secondary-700 bg-white dark:bg-secondary-900 p-4 overflow-x-auto"
      aria-label={label}
    >
      <div ref={containerRef} className="flex justify-center min-h-[8rem]" />
      {error ? (
        <p className="mt-3 text-sm text-secondary-600 dark:text-secondary-300" role="alert">
          Could not render diagram: {error}
        </p>
      ) : null}
    </figure>
  );
}
