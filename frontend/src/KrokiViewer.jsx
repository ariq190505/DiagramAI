import React, { useState, useEffect } from 'react';
import pako from 'pako';

// Algoritma kompresi zlib + base64 yang dibutuhakan Kroki API
function encodeKroki(source) {
    const data = new TextEncoder().encode(source);
    const compressed = pako.deflate(data, { level: 9 });
    let result = '';
    // Avoid Max Call Stack Size by iterating manually
    for (let i = 0; i < compressed.length; i++) {
        result += String.fromCharCode(compressed[i]);
    }
    return btoa(result).replace(/\+/g, '-').replace(/\//g, '_');
}

export default function KrokiViewer({ code, format }) {
    const [svgUrl, setSvgUrl] = useState('');
    const [error, setError] = useState(null);

    useEffect(() => {
        try {
            if (!code) return;
            setError(null);
            const encoded = encodeKroki(code);
            // format: d2, structurizr, atau plantuml
            setSvgUrl(`https://kroki.io/${format}/svg/${encoded}`);
        } catch (e) {
            console.error("Kroki encoding error:", e);
            setError("Render error");
        }
    }, [code, format]);

    if (error) {
        return (
            <div style={{ color: '#FC8181', padding: '16px', background: 'rgba(252,129,129,0.1)', borderRadius: '8px', fontSize: 12 }}>
                {error}
            </div>
        );
    }

    if (!svgUrl) return null;

    return (
        <div className="kroki-container" style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <img src={svgUrl} alt={`${format} diagram`} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
        </div>
    );
}
