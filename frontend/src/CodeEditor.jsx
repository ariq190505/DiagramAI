import React, { useCallback } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { javascript } from '@codemirror/lang-javascript';
import { EditorView } from '@codemirror/view';
import { createTheme } from '@uiw/codemirror-themes';
import { tags as t } from '@lezer/highlight';

/* ── Custom dark theme matching our new design system ─── */
const diagramTheme = createTheme({
    theme: 'dark',
    settings: {
        background: 'transparent',
        backgroundImage: '',
        foreground: '#e4e4e7',
        caret: '#3b82f6',
        selection: 'rgba(59, 130, 246, 0.2)',
        selectionMatch: 'rgba(59, 130, 246, 0.3)',
        lineHighlight: 'rgba(255, 255, 255, 0.03)',
        gutterBackground: 'transparent',
        gutterForeground: '#52525b',
        gutterBorder: 'transparent',
        gutterActiveForeground: '#a1a1aa',
    },
    styles: [
        { tag: t.comment, color: '#52525b', fontStyle: 'italic' },
        { tag: t.keyword, color: '#3b82f6', fontWeight: 'bold' },
        { tag: t.string, color: '#10b981' },
        { tag: t.number, color: '#f59e0b' },
        { tag: t.operator, color: '#3b82f6' },
        { tag: t.punctuation, color: '#a1a1aa' },
        { tag: t.variableName, color: '#e4e4e7' },
        { tag: t.propertyName, color: '#8b5cf6' },
        { tag: t.typeName, color: '#06b6d4' },
        { tag: t.bracket, color: '#3b82f6' },
        { tag: t.tagName, color: '#3b82f6', fontWeight: 'bold' },
        { tag: t.attributeName, color: '#60a5fa' },
        { tag: t.attributeValue, color: '#34d399' },
        { tag: t.definition(t.variableName), color: '#fbbf24' },
    ],
});

/* ── Editor extensions ─────────────────────────────── */
const baseExtensions = [
    javascript({ jsx: false }),
    EditorView.lineWrapping,
    EditorView.theme({
        '&': {
            fontSize: '12px',
            fontFamily: '"JetBrains Mono", "Fira Code", monospace',
            height: '100%',
            outline: 'none !important',
        },
        '&.cm-focused': {
            outline: 'none !important',
        },
        '.cm-content': {
            padding: '16px 8px',
            caretColor: '#3b82f6',
        },
        '.cm-line': {
            lineHeight: '1.7',
            padding: '0 8px',
        },
        '.cm-gutters': {
            borderRight: '1px solid #27272a',
            minWidth: '40px',
            paddingRight: '4px',
            backgroundColor: '#09090b',
        },
        '.cm-cursor': {
            borderLeftColor: '#3b82f6',
            borderLeftWidth: '2px',
        },
        '.cm-selectionBackground': {
            backgroundColor: 'rgba(59, 130, 246, 0.2) !important',
        },
        '.cm-scroller': {
            overflow: 'auto',
            height: '100%',
        },
        '.cm-activeLineGutter': {
            backgroundColor: 'rgba(255,255,255,0.02)',
            color: '#e4e4e7',
        },
        '.cm-activeLine': {
            backgroundColor: 'rgba(255,255,255,0.02)',
        },
    }),
];

export default function CodeEditor({ value, onChange }) {
    const handleChange = useCallback((val) => {
        onChange?.(val);
    }, [onChange]);

    return (
        <div className="w-full h-full bg-[#09090b]">
            <CodeMirror
                value={value}
                extensions={baseExtensions}
                theme={diagramTheme}
                onChange={handleChange}
                basicSetup={{
                    lineNumbers: true,
                    highlightActiveLineGutter: true,
                    highlightSpecialChars: true,
                    foldGutter: false,
                    dropCursor: false,
                    allowMultipleSelections: false,
                    indentOnInput: true,
                    bracketMatching: true,
                    closeBrackets: false,
                    autocompletion: false,
                    rectangularSelection: false,
                    crosshairCursor: false,
                    highlightActiveLine: true,
                    highlightSelectionMatches: true,
                    closeBracketsKeymap: false,
                    searchKeymap: false,
                    foldKeymap: false,
                    completionKeymap: false,
                    lintKeymap: false,
                }}
                className="h-full"
                height="100%"
            />
        </div>
    );
}
