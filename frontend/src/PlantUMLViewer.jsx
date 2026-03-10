import React, { useState } from 'react';
import plantumlEncoder from 'plantuml-encoder';

export default function PlantUMLViewer({ chart }) {
    const [error, setError] = useState(false);

    if (!chart || chart.trim() === '') return null;

    let processedChart = chart.trim();
    if (processedChart.startsWith('activityDiagram') || !processedChart.startsWith('@startuml')) {
        if (!processedChart.startsWith('@startuml')) {
            processedChart = `@startuml\n${processedChart}`;
        }
        if (!processedChart.endsWith('@enduml')) {
            processedChart = `${processedChart}\n@enduml`;
        }
    }

    const encodedUrl = plantumlEncoder.encode(processedChart);
    const imageUrl = `https://www.plantuml.com/plantuml/svg/${encodedUrl}`;

    return (
        <div style={{
            width: '100%',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            overflow: 'auto',
            padding: 16,
            borderRadius: 16,
            minHeight: 400,
            transition: 'all 0.3s',
            background: 'rgba(255,255,255,0.02)',
            position: 'relative'
        }}>
            {error ? (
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
                        ⚠ PlantUML Error
                    </span>
                    Failed to load PlantUML diagram from remote server.
                    <details style={{ marginTop: 10, opacity: 0.8 }}>
                        <summary style={{ fontWeight: 600, fontSize: 11, cursor: 'pointer' }}>View raw code</summary>
                        <pre style={{
                            marginTop: 8, overflowX: 'auto',
                            padding: '10px 14px',
                            background: 'rgba(0,0,0,0.4)',
                            border: '1px solid rgba(255,255,255,0.06)',
                            borderRadius: 10,
                            fontSize: 11,
                            color: '#A8C8FF',
                            lineHeight: 1.6
                        }}>{processedChart}</pre>
                    </details>
                </div>
            ) : (
                <img
                    src={imageUrl}
                    alt="PlantUML Diagram"
                    onError={() => setError(true)}
                    style={{
                        maxWidth: '100%',
                        height: 'auto',
                        objectFit: 'contain',
                        borderRadius: 12,
                        filter: 'drop-shadow(0 8px 32px rgba(0,0,0,0.5))'
                    }}
                />
            )}
        </div>
    );
}
