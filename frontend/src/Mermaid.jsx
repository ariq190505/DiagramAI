import React, { useEffect, useRef, useState } from 'react';
import mermaid from 'mermaid';

const renderMermaidConfig = (isDark) => {
    mermaid.initialize({
        startOnLoad: false,
        theme: isDark ? 'dark' : 'base',
        securityLevel: 'loose',
        fontFamily: '"Inter", sans-serif',
        themeVariables: isDark ? {
            darkMode: true,
            background: 'transparent',
            primaryColor: '#1e2d45',
            primaryTextColor: '#E2E8F0',
            primaryBorderColor: 'rgba(212,175,55,0.4)',
            lineColor: 'rgba(212,175,55,0.6)',
            edgeLabelBackground: '#0d1220',
            nodeTextColor: '#E2E8F0',
            clusterBkg: 'rgba(255,255,255,0.03)',
            clusterBorder: 'rgba(255,255,255,0.08)',
            mainBkg: 'rgba(30,45,69,0.9)',
        } : {
            darkMode: false,
            background: 'transparent',
            primaryColor: '#f8fafc',
            primaryTextColor: '#0f172a',
            primaryBorderColor: '#cbd5e1',
            lineColor: '#64748b',
            edgeLabelBackground: '#ffffff',
            nodeTextColor: '#0f172a',
            clusterBkg: 'rgba(241,245,249,0.5)',
            clusterBorder: '#e2e8f0',
            mainBkg: '#ffffff',
        }
    });
};

export default function Mermaid({ chart, darkMode, onNodeClick }) {
    const containerRef = useRef(null);
    const [svgContent, setSvgContent] = useState('');
    const [error, setError] = useState('');

    useEffect(() => {
        let isMounted = true;
        if (!chart) return;

        renderMermaidConfig(darkMode);

        const renderChart = async () => {
            try {
                setError('');
                const id = `mermaid-svg-${Math.round(Math.random() * 10000000)}`;
                const { svg } = await mermaid.render(id, chart);
                if (isMounted) {
                    setSvgContent(svg);
                }
            } catch (err) {
                if (isMounted) {
                    console.error('Mermaid parsing error:', err);
                    setError('Failed to render diagram. The AI might have generated invalid Mermaid syntax.');
                }
            }
        };

        renderChart();
        return () => { isMounted = false; };
    }, [chart, darkMode]);

    if (error) {
        return (
            <div style={{
                maxWidth: 520,
                background: 'rgba(252,129,129,0.07)',
                border: '1px solid rgba(252,129,129,0.2)',
                borderRadius: 14,
                padding: '18px 20px',
                color: '#FC8181',
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: 12
            }}>
                <span style={{ fontWeight: 700, display: 'block', marginBottom: 8, fontSize: 13 }}>
                    ⚠ Mermaid Syntax Error
                </span>
                {error}
                <details style={{ marginTop: 10, opacity: 0.8, cursor: 'pointer' }}>
                    <summary style={{ fontWeight: 600, fontSize: 11, cursor: 'pointer' }}>View generated code</summary>
                    <pre style={{
                        marginTop: 8, textAlign: 'left', overflowX: 'auto',
                        padding: '10px 14px',
                        background: 'rgba(0,0,0,0.4)',
                        border: '1px solid rgba(255,255,255,0.06)',
                        borderRadius: 10,
                        fontSize: 11,
                        color: '#A8C8FF',
                        lineHeight: 1.6
                    }}>{chart}</pre>
                </details>
            </div>
        );
    }

    const handleSvgClick = (e) => {
        if (!onNodeClick) return;
        // Find nearest interactable SVG element
        const target = e.target.closest('.node, .actor, .classGroup, .edgeLabel, g.label');
        if (target) {
            e.stopPropagation();
            e.preventDefault();

            // Extract text content carefully
            let text = '';
            // Mermaid often uses extra spans or foreignObjects
            if (target.querySelector('.nodeLabel')) {
                text = target.querySelector('.nodeLabel').textContent;
            } else if (target.querySelector('span')) {
                text = target.querySelector('span').textContent;
            } else {
                text = target.textContent;
            }

            if (text && text.trim()) {
                onNodeClick(text.trim(), target.id);
            }
        }
    };

    return (
        <div
            ref={containerRef}
            className="mermaid-box w-full flex justify-center items-center overflow-visible transition-all"
            style={{ padding: 16 }}
            onClick={handleSvgClick}
            dangerouslySetInnerHTML={{ __html: svgContent }}
        />
    );
}
