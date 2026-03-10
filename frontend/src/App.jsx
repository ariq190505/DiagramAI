import React, { useState, useEffect, useRef, useCallback } from "react";
import { TransformWrapper, TransformComponent } from "react-zoom-pan-pinch";
import { toPng, toBlob } from "html-to-image";
import { saveAs } from "file-saver";
import axios from "axios";
import { motion, AnimatePresence } from "framer-motion";
import Mermaid from "./Mermaid";
import KrokiViewer from "./KrokiViewer";
import CodeEditor from "./CodeEditor";
import { ToastContainer, useToast } from "./Toast";
import LandingPage from "./LandingPage";

const AutoCenter = ({ centerView, diagramCode }) => {
  useEffect(() => {
    if (diagramCode) {
      // Delay just enough to let SVG fully mount before centering
      const timer = setTimeout(() => {
        centerView(1, 400); // target scale: 1, animation time: 400ms
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [diagramCode, centerView]);
  return null;
};

const DIAGRAM_TYPES = [
  { id: "flowchart", label: "Flowchart", icon: "schema" },
  { id: "sequence", label: "Sequence", icon: "reorder" },
  { id: "class", label: "UML Architecture", icon: "account_tree" },
  { id: "erd", label: "Entity Relationship", icon: "database" },
  { id: "mindmap", label: "Mind Map", icon: "psychology" },
  { id: "architecture", label: "Architecture", icon: "layers" },
  { id: "state", label: "State Machine", icon: "route" },
  { id: "activity", label: "Activity Diagram", icon: "directions_run" },
];

const ENGINES = [
  { id: "mermaid", label: "Mermaid" },
  { id: "plantuml", label: "PlantUML" },
  { id: "d2", label: "D2" },
];

const QUICK_STARTERS = [
  { label: "🛒 E-commerce", prompt: "A microservices checkout flow including a React frontend connecting to an API Gateway, an Auth Service, and a Stripe payment processor." },
  { label: "🔐 OAuth2 Flow", prompt: "Sequence diagram for OAuth2 authorization code flow with a web app, authorization server, and resource server." },
  { label: "☁️ AWS Architecture", prompt: "AWS Architecture with Route53, CloudFront, ALB, ECS auto-scaling group, RDS PostgreSQL, and S3 for assets." },
];

export default function App() {
  const [isStarted, setIsStarted] = useState(false);
  const [tabs, setTabs] = useState([{ id: 1, title: 'Diagram 1', prompt: '', code: '', type: 'flowchart', format: 'mermaid' }]);
  const [activeTabId, setActiveTabId] = useState(1);

  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [diagramCode, setDiagramCode] = useState("");
  const [showCode, setShowCode] = useState(false);
  const [darkMode, setDarkMode] = useState(true);

  const [history, setHistory] = useState(() => {
    try {
      const saved = localStorage.getItem("diagram_history");
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error("Error loading history", e);
    }
    return [];
  });

  const [showHistory, setShowHistory] = useState(false);
  const [showRightSidebar, setShowRightSidebar] = useState(window.innerWidth >= 768);
  const [showLeftSidebar, setShowLeftSidebar] = useState(false);
  const [showHotkeys, setShowHotkeys] = useState(false);

  const [selectedType, setSelectedType] = useState("flowchart");
  const [selectedFormat, setSelectedFormat] = useState("mermaid");

  const [refineLoading, setRefineLoading] = useState(null);
  const [customRefinePrompt, setCustomRefinePrompt] = useState("");

  const [editNodeData, setEditNodeData] = useState(null);

  const canvasRef = useRef(null);
  const debounceRef = useRef(null);
  const mainContainerRef = useRef(null);
  const { toasts, showToast } = useToast();

  // Switch tabs helper
  const switchTab = (tabId) => {
    // Save current state to current tab
    setTabs(prev => prev.map(t =>
      t.id === activeTabId
        ? { ...t, prompt, code: diagramCode, type: selectedType, format: selectedFormat }
        : t
    ));

    const newTab = tabs.find(t => t.id === tabId);
    if (newTab) {
      setActiveTabId(tabId);
      setPrompt(newTab.prompt);
      setDiagramCode(newTab.code);
      setSelectedType(newTab.type);
      setSelectedFormat(newTab.format);
    }
  };

  const createTab = () => {
    // Save current
    setTabs(prev => {
      const updated = prev.map(t =>
        t.id === activeTabId
          ? { ...t, prompt, code: diagramCode, type: selectedType, format: selectedFormat }
          : t
      );
      const newId = Date.now();
      const newTab = { id: newId, title: `Diagram ${updated.length + 1}`, prompt: '', code: '', type: 'flowchart', format: 'mermaid' };
      return [...updated, newTab];
    });
    // Immediately set UI state
    setActiveTabId(Date.now()); // Will be slight mismatch in milliseconds if done inline, let's fix:
  };

  const handleCreateNewTab = () => {
    const newId = Date.now();
    setTabs(prev => {
      const updated = prev.map(t =>
        t.id === activeTabId
          ? { ...t, prompt, code: diagramCode, type: selectedType, format: selectedFormat }
          : t
      );
      return [...updated, { id: newId, title: `Diagram ${updated.length + 1}`, prompt: '', code: '', type: 'flowchart', format: 'mermaid' }];
    });
    setActiveTabId(newId);
    setPrompt('');
    setDiagramCode('');
    setSelectedType('flowchart');
    setSelectedFormat('mermaid');
  };

  const closeTab = (e, tabId) => {
    e.stopPropagation();
    if (tabs.length === 1) return; // Don't close last tab
    const newTabs = tabs.filter(t => t.id !== tabId);
    setTabs(newTabs);
    if (activeTabId === tabId) {
      const nextTab = newTabs[newTabs.length - 1];
      setActiveTabId(nextTab.id);
      setPrompt(nextTab.prompt);
      setDiagramCode(nextTab.code);
      setSelectedType(nextTab.type);
      setSelectedFormat(nextTab.format);
    }
  };

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  // Global Hotkeys
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        generateDiagram();
      }
      if ((e.ctrlKey || e.metaKey) && e.key === '\\') {
        e.preventDefault();
        if (diagramCode) setShowCode(prev => !prev);
      }
      if (e.key === 'Escape') {
        setShowHotkeys(false);
        setEditNodeData(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [prompt, diagramCode, selectedType, selectedFormat]); // Dependencies form current state

  const handleNodeClick = useCallback((text, id) => {
    if (!text || text.length < 1) return;
    setEditNodeData({ originalText: text, newText: text, id });
  }, []);

  const applyNodeEdit = () => {
    if (!editNodeData || editNodeData.originalText === editNodeData.newText) {
      setEditNodeData(null);
      return;
    }

    let newCode = diagramCode;

    // Attempt exact string replacement first
    if (newCode.includes(editNodeData.originalText)) {
      newCode = newCode.split(editNodeData.originalText).join(editNodeData.newText);
      setDiagramCode(newCode);
      showToast("Visual edit applied directly!", "success");
    } else {
      // Fallback to AI if exact string not found (e.g. quotes or markdown issues)
      showToast("Applying smart revision...", "info");
      refineDiagram("custom", `Change the node specifically labeled "${editNodeData.originalText}" to "${editNodeData.newText}"`);
    }
    setEditNodeData(null);
  };

  const handleCodeChange = useCallback((value) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setDiagramCode(value);
    }, 800);
  }, []);

  const generateDiagram = async (
    e,
    overrideFormat = null,
    overrideType = null,
  ) => {
    e?.preventDefault?.();
    if (!prompt.trim()) return;
    const targetFormat = overrideFormat || selectedFormat;
    const targetType = overrideType || selectedType;

    setLoading(true);
    setError(null);
    setDiagramCode("");
    setShowCode(false);
    try {
      const response = await axios.post(
        "http://localhost:8000/api/generate-diagram",
        {
          prompt,
          diagram_type: targetType,
          format: targetFormat,
        },
      );
      if (response.data?.mermaid_code) {
        const newCode = response.data.mermaid_code;
        setDiagramCode(newCode);

        // Update active tab title
        setTabs(prev => prev.map(t =>
          t.id === activeTabId
            ? { ...t, title: prompt.slice(0, 15) + (prompt.length > 15 ? '...' : '') }
            : t
        ));

        // Save to History
        setHistory((prev) => {
          const newItem = {
            id: Date.now(),
            prompt,
            code: newCode,
            type: targetType,
            format: targetFormat,
            date: new Date().toLocaleString(),
          };
          const updated = [newItem, ...prev].slice(0, 50); // Keep max 50
          localStorage.setItem("diagram_history", JSON.stringify(updated));
          return updated;
        });

        showToast("Diagram generated successfully!", "success");
      } else setError("No diagram generated. Please try again.");
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        "Failed to connect to the backend server.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleFormatChange = (newFormat) => {
    if (newFormat === selectedFormat) return;
    setSelectedFormat(newFormat);
    if (diagramCode && prompt) {
      generateDiagram(null, newFormat, selectedType);
    } else if (diagramCode && !prompt) {
      setDiagramCode("");
    }
  };

  const handleTypeChange = (newType) => {
    if (newType === selectedType) return;
    setSelectedType(newType);
    if (diagramCode && prompt) {
      generateDiagram(null, selectedFormat, newType);
    } else if (diagramCode && !prompt) {
      setDiagramCode("");
    }
  };

  const refineDiagram = async (action, customInstructions = "") => {
    if (!diagramCode || refineLoading) return;
    setRefineLoading(action);
    try {
      const response = await axios.post(
        "http://localhost:8000/api/refine-diagram",
        {
          current_code: diagramCode,
          action,
          diagram_type: selectedType,
          format: selectedFormat,
          original_prompt: prompt,
          custom_instructions: customInstructions
        },
      );
      if (response.data?.mermaid_code) {
        const newCode = response.data.mermaid_code;
        setDiagramCode(newCode);

        setHistory((prev) => {
          const newItem = {
            id: Date.now(),
            prompt: `Refined (${action}): ${prompt.slice(0, 20)}...`,
            code: newCode,
            type: selectedType,
            format: selectedFormat,
            date: new Date().toLocaleString(),
          };
          const updated = [newItem, ...prev].slice(0, 50);
          localStorage.setItem("diagram_history", JSON.stringify(updated));
          return updated;
        });

        if (action === "custom") {
          setCustomRefinePrompt("");
          showToast("Successfully applied custom revisions!", "success");
        } else {
          showToast(`Diagram refined successfully! Action: ${action}`, "success");
        }
      }
    } catch (err) {
      console.error(err);
      showToast("Refinement failed. Try again.", "error");
    } finally {
      setRefineLoading(null);
    }
  };

  const exportSvg = () => {
    // Determine the container we need to scrape from based on selected format
    const isMermaid = selectedFormat === "mermaid";
    const svgEl = isMermaid
      ? document.querySelector('.mermaid-box svg')
      : document.querySelector('.kroki-container svg');

    if (!svgEl) {
      showToast("SVG export is not available or SVG not fully loaded.", "warning");
      return;
    }
    try {
      // Clone the node to manipulate for export without breaking UI
      const clone = svgEl.cloneNode(true);

      // Some Mermaid/Kroki svgs don't set xmlns, which makes them invalid when saved
      if (!clone.getAttribute("xmlns")) {
        clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      }

      const serializer = new XMLSerializer();
      const svgString = serializer.serializeToString(clone);

      const blob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
      saveAs(blob, `diagram-${selectedFormat}-${Date.now()}.svg`);

      showToast("SVG exported successfully in High Quality!", "success");
    } catch (err) {
      console.error("SVG Export Error:", err);
      showToast("Error exporting SVG", "error");
    }
  };

  const exportPng = async () => {
    // Find the nearest wrapper to capture
    const target = document.querySelector(".mermaid-box svg") || document.querySelector(".kroki-container svg") || document.querySelector(".react-transform-component") || canvasRef.current;

    if (!target) {
      showToast("Failed to find diagram container for export.", "error");
      return;
    }

    // Set loading indicator specifically for export
    const previousTitle = document.title;
    document.title = "Exporting High-Res PNG...";

    try {
      showToast("Rendering High-Resolution PNG...", "info");

      // Delay slightly to let toast render
      await new Promise(r => setTimeout(r, 100));

      const dataUrl = await toPng(target, {
        quality: 1,
        backgroundColor: darkMode ? "#09090b" : "#ffffff", // Pure white for better legibility on non-darkmode exports
        pixelRatio: 4, // Increase pixelRatio from 2 to 4 for ultra-high definition
        style: {
          margin: "0 auto",
          padding: "20px" // Add breathing room to exported PNG
        }
      });

      saveAs(dataUrl, `diagram-export-${Date.now()}.png`);
      showToast("High Quality PNG Downloaded!", "success");
    } catch (err) {
      console.error(err);
      showToast("Failed to render High Quality PNG. Try again.", "error");
    } finally {
      document.title = previousTitle;
    }
  };

  const copyImageToClipboard = async () => {
    const target = document.querySelector(".react-transform-component") || canvasRef.current;
    if (!target) return;
    try {
      const blob = await toBlob(target, {
        quality: 1,
        backgroundColor: darkMode ? "#09090b" : "#fafafa",
        pixelRatio: 2,
      });
      await navigator.clipboard.write([
        new ClipboardItem({ "image/png": blob })
      ]);
      showToast("Image copied to clipboard!", "success");
    } catch (err) {
      console.error(err);
      showToast("Failed to copy image to clipboard", "error");
    }
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      mainContainerRef.current?.requestFullscreen().catch(err => {
        showToast(`Error attempting to enable fullscreen: ${err.message}`, "error");
      });
    } else {
      document.exitFullscreen();
    }
  };

  const currentTypeMeta = DIAGRAM_TYPES.find((t) => t.id === selectedType);
  const currentFormatMeta = ENGINES.find((e) => e.id === selectedFormat) || {
    label: "Mermaid",
  };

  if (!isStarted) {
    return <LandingPage onGetStarted={() => setIsStarted(true)} />;
  }

  return (
    <div className="h-screen w-full flex flex-col font-sans" ref={mainContainerRef}>
      <div className="bg-noise absolute inset-0 z-0 pointer-events-none opacity-40"></div>

      {/* Sleek Top Navigation */}
      <header className="h-[60px] shrink-0 flex items-center justify-between px-6 border-b border-border-light dark:border-border-dark bg-white/70 dark:bg-surface-dark/70 backdrop-blur-xl z-50">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowLeftSidebar(!showLeftSidebar)}
            className="md:hidden icon-btn w-8 h-8 rounded-xl bg-slate-100 dark:bg-border-dark flex items-center justify-center text-slate-600 dark:text-slate-300 transition-all duration-300 shadow-sm"
          >
            <span className="material-symbols-outlined text-[20px]">menu</span>
          </button>
          <div
            className="flex items-center gap-3 cursor-pointer group"
          >
            <div className="hidden md:flex w-8 h-8 rounded-xl bg-primary/10 items-center justify-center text-primary group-hover:bg-primary group-hover:text-white transition-all duration-300 shadow-sm">
              <span className="material-symbols-outlined text-lg">
                account_tree
              </span>
            </div>
            <h1 className="text-sm font-bold tracking-tight text-slate-900 dark:text-white hidden sm:block">
              AI Diagram Studio
            </h1>
          </div>
        </div>

        <div className="flex-1"></div>

        <div className="flex items-center gap-4">
          <button onClick={() => setShowHotkeys(true)} className="hidden sm:flex text-xs font-semibold text-slate-500 bg-slate-100 dark:bg-border-dark px-2.5 py-1 rounded-md hover:text-primary transition-colors">
            <span className="material-symbols-outlined text-[14px] mr-1">keyboard</span>
            Shortcuts
          </button>

          <div className="flex items-center gap-1">
            <button
              onClick={() => setShowHistory(true)}
              className="icon-btn relative group"
              title="View History"
            >
              <span className="material-symbols-outlined text-xl group-hover:-rotate-12 transition-transform">
                history
              </span>
              {history.length > 0 && (
                <span className="absolute top-2 right-2 w-2 h-2 bg-primary rounded-full ring-2 ring-white dark:ring-surface-dark"></span>
              )}
            </button>
            <button
              onClick={() => setDarkMode(!darkMode)}
              className="icon-btn group"
              title="Toggle Theme"
            >
              <span className="material-symbols-outlined text-xl group-hover:rotate-45 transition-transform duration-500">
                {darkMode ? "light_mode" : "dark_mode"}
              </span>
            </button>
            <div className="w-[1px] h-5 bg-border-light dark:bg-border-dark mx-1"></div>
            <button
              onClick={() => setShowRightSidebar(!showRightSidebar)}
              className={`icon-btn group ${showRightSidebar ? 'text-slate-800 dark:text-white' : ''}`}
              title="Toggle Sidebar"
            >
              <span className="material-symbols-outlined text-xl group-hover:scale-110 transition-transform">
                {showRightSidebar ? 'right_panel_close' : 'right_panel_open'}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Layout */}
      <div className="flex flex-1 overflow-hidden relative z-10 w-full">

        {/* Left Sidebar Overlay */}
        {showLeftSidebar && (
          <div
            className="fixed inset-0 bg-slate-900/40 dark:bg-black/60 z-30 md:hidden backdrop-blur-sm"
            onClick={() => setShowLeftSidebar(false)}
          ></div>
        )}

        {/* Left Sidebar - Diagram Types */}
        <aside className={`absolute md:relative z-40 transition-transform duration-300 ease-in-out border-r border-border-light dark:border-border-dark bg-white/95 dark:bg-surface-dark/95 md:bg-white/40 md:dark:bg-surface-dark/40 backdrop-blur-xl flex flex-col pt-6 font-medium h-full w-[260px] max-w-[80vw] ${showLeftSidebar ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}>
          <div className="px-5 mb-3 flex items-center justify-between">
            <h3 className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">
              Diagram Models
            </h3>
            <button onClick={() => setShowLeftSidebar(false)} className="md:hidden icon-btn p-1 -mt-1 -mr-2">
              <span className="material-symbols-outlined text-[16px]">close</span>
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-3 space-y-1">
            {DIAGRAM_TYPES.map((type) => (
              <button
                key={type.id}
                onClick={() => handleTypeChange(type.id)}
                className={`sidebar-item w-full ${selectedType === type.id ? "sidebar-item-active" : "sidebar-item-inactive"
                  }`}
              >
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${selectedType === type.id ? 'bg-primary/20' : 'bg-slate-100 dark:bg-border-dark'}`}>
                  <span className="material-symbols-outlined text-sm">
                    {type.icon}
                  </span>
                </div>
                <span>{type.label}</span>
              </button>
            ))}
          </div>

          <div className="px-5 mt-2 mb-6 border-t border-white/60 dark:border-white/10 pt-5">
            <h3 className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-3">
              Render Engine
            </h3>
            <div className="flex bg-white/40 dark:bg-black/30 backdrop-blur-xl p-1.5 rounded-2xl border border-white/60 dark:border-white/10 shadow-inner">
              {ENGINES.map((eng) => (
                <button
                  key={eng.id}
                  onClick={() => handleFormatChange(eng.id)}
                  className={`flex-1 py-1.5 text-xs font-bold rounded-xl transition-all duration-300 ${selectedFormat === eng.id
                    ? "bg-white/90 dark:bg-white/10 text-primary dark:text-primary shadow-md ring-1 ring-white/50 dark:ring-white/5"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-white/30 dark:hover:bg-white/5"
                    }`}
                >
                  {eng.label}
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Center Canvas Workspace */}
        <main className="flex-1 min-w-0 relative bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] dark:bg-[radial-gradient(#27272a_1px,transparent_1px)] [background-size:24px_24px] flex flex-col justify-center items-center p-4 md:p-8 overflow-hidden z-10 w-full h-full">

          {/* Floating Workspace Tabs */}
          <div className="absolute top-4 left-4 flex items-center gap-1.5 overflow-x-auto z-40 hide-scrollbar p-1.5 bg-white/40 dark:bg-black/30 backdrop-blur-xl border border-white/60 dark:border-white/10 rounded-2xl w-fit max-w-[calc(100vw-320px)] shadow-sm">
            {tabs.map(tab => (
              <div
                key={tab.id}
                onClick={() => switchTab(tab.id)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-all duration-300 whitespace-nowrap ${activeTabId === tab.id
                  ? 'bg-white/90 dark:bg-white/10 text-primary dark:text-primary shadow-sm ring-1 ring-white/50 dark:ring-white/5'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-white/30 dark:hover:bg-white/5'}`}
              >
                <div className="w-1.5 h-1.5 rounded-full bg-primary/80 animate-pulse-slow"></div>
                <span className="truncate max-w-[120px]">{tab.title}</span>
                {tabs.length > 1 && (
                  <span
                    onClick={(e) => closeTab(e, tab.id)}
                    className="material-symbols-outlined text-[14px] opacity-40 hover:opacity-100 text-slate-400 hover:text-red-500 transition-colors"
                  >
                    close
                  </span>
                )}
              </div>
            ))}
            <button onClick={handleCreateNewTab} className="p-1.5 ml-1 text-slate-400 hover:text-primary rounded-xl hover:bg-white/60 dark:hover:bg-white/10 transition-all">
              <span className="material-symbols-outlined text-[18px]">add</span>
            </button>
          </div>

          {/* Top floating tools for generated diagram */}
          {diagramCode && (
            <motion.div
              initial={{ y: -20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              className="absolute top-8 left-1/2 -translate-x-1/2 glass-panel rounded-xl px-2 py-1.5 flex items-center gap-1 z-30"
            >
              <button
                onClick={() => setShowCode(!showCode)}
                className={`px-3 py-1.5 rounded-lg flex items-center gap-2 text-xs font-bold transition-all ${showCode
                  ? "bg-primary/10 text-primary dark:text-primary ring-1 ring-primary/30"
                  : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-border-dark"
                  }`}
              >
                <span className="material-symbols-outlined text-[18px]">
                  integration_instructions
                </span>
                Live Source
              </button>
              <div className="w-[1px] h-5 bg-border-light dark:bg-border-dark mx-2"></div>
              <button
                onClick={copyImageToClipboard}
                className="icon-btn text-xs font-semibold px-3 py-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white flex gap-2"
                title="Copy Diagram to Clipboard"
              >
                <span className="material-symbols-outlined text-[18px]">content_copy</span>
                Copy Image
              </button>
              <button
                onClick={exportSvg}
                className="icon-btn text-xs font-semibold px-3 py-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white flex gap-2"
                title="Export as SVG"
              >
                <span className="material-symbols-outlined text-[18px]">code_blocks</span>
                SVG
              </button>
              <button
                onClick={exportPng}
                className="btn-primary ml-2 px-4 py-1.5 rounded-lg text-xs"
              >
                <span className="material-symbols-outlined text-[16px]">download</span>
                Save PNG
              </button>
              <div className="w-[1px] h-5 bg-border-light dark:bg-border-dark mx-2"></div>
              <button
                onClick={toggleFullscreen}
                className="icon-btn px-2 py-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                title="Fullscreen"
              >
                <span className="material-symbols-outlined text-[18px]">fullscreen</span>
              </button>
            </motion.div>
          )}

          {!diagramCode ? (
            <motion.div
              key="generator-view"
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.5 }}
              className="max-w-2xl w-full flex flex-col items-center"
            >
              <div className="w-20 h-20 bg-white dark:bg-surface-dark border border-border-light dark:border-border-dark rounded-[24px] shadow-glass-light dark:shadow-glass-dark mb-8 flex items-center justify-center relative overflow-hidden group">
                <div className="absolute inset-0 bg-primary/20 blur-xl scale-150 rounded-full"></div>
                {loading ? (
                  <div className="relative w-12 h-12 flex items-center justify-center z-10 group-hover:scale-105 transition-transform duration-500">
                    <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-primary to-accent rounded-full animate-spin blur-[4px] opacity-90"></div>
                    <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-primary to-accent rounded-full animate-spin"></div>
                    <div className="absolute inset-[3px] bg-white dark:bg-surface-dark rounded-full z-10"></div>
                    <span className="material-symbols-outlined text-transparent bg-clip-text bg-gradient-to-br from-primary to-accent relative z-20 animate-pulse text-2xl font-bold">
                      hub
                    </span>
                  </div>
                ) : (
                  <span className="material-symbols-outlined text-4xl text-primary transform group-hover:scale-110 transition-transform relative z-10">magic_button</span>
                )}
              </div>
              <h2 className="text-3xl md:text-5xl font-extrabold tracking-tight mb-4 text-center text-slate-900 dark:text-white px-2">
                Designing <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-blue-400">Architecture</span>
              </h2>
              <p className="text-slate-500 dark:text-slate-400 mb-6 md:mb-8 text-center max-w-lg leading-relaxed text-sm md:text-base px-5">
                Describe your software architecture, sequence flow, or database schema, and let AI generate a stunning visualization instantly.
              </p>

              <div className="w-full relative group shadow-lg dark:shadow-xl rounded-[24px] px-2 md:px-0">
                <div className="absolute -inset-[2px] bg-gradient-to-r from-primary via-blue-400 to-accent rounded-[26px] opacity-20 blur-md group-focus-within:opacity-60 transition duration-500 md:block hidden"></div>
                <div className="relative bg-white dark:bg-[#09090b] rounded-[24px] border border-slate-200 dark:border-border-dark overflow-hidden transition-all duration-300 flex flex-col mx-2 md:mx-0">
                  <textarea
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    onKeyDown={(e) => {
                      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") generateDiagram(e);
                    }}
                    className="w-full bg-transparent text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-600 text-sm p-6 resize-none min-h-[140px] focus:outline-none"
                    placeholder="E.g., A microservices checkout flow including a React frontend connecting to an API Gateway, an Auth Service, and a Stripe payment processor..."
                  />

                  <div className="p-4 pt-1 flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-0 bg-white dark:bg-[#09090b]">
                    <span className="hidden sm:inline-block text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-widest bg-slate-100 dark:bg-surface-dark px-2 py-1 rounded-md">
                      Cmd/Ctrl + Enter to render
                    </span>
                    <button
                      onClick={generateDiagram}
                      disabled={loading || !prompt.trim()}
                      className="w-full sm:w-auto btn-primary py-2 px-5 hover:shadow-[0_0_25px_rgba(59,130,246,0.6)] animate-pulse-slow font-bold"
                    >
                      {loading ? "Synthesizing..." : "Generate Concept"}
                      <span className="material-symbols-outlined text-[18px]">
                        bolt
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Quick Starters */}
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                {QUICK_STARTERS.map((starter, i) => (
                  <button
                    key={i}
                    onClick={() => {
                      setPrompt(starter.prompt);
                      // Auto trigger? Let's just fill the prompt
                    }}
                    className="px-3 py-1.5 text-xs font-semibold rounded-full bg-slate-100 dark:bg-border-dark text-slate-600 dark:text-slate-300 hover:bg-primary/10 hover:text-primary dark:hover:bg-primary/20 transition-colors border border-transparent hover:border-primary/20"
                  >
                    {starter.label}
                  </button>
                ))}
              </div>

              {error && (
                <div className="mt-6 px-4 py-3 bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 text-red-600 dark:text-red-400 rounded-xl text-sm font-medium flex items-center gap-2">
                  <span className="material-symbols-outlined text-[18px]">error</span>
                  {error}
                </div>
              )}
            </motion.div>
          ) : (
            // Canvas View
            <motion.div
              key="canvas-view"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5 }}
              className="w-full h-full flex relative z-10" style={{ cursor: "grab" }}
            >
              <div ref={canvasRef} className="flex-1 w-full h-full relative">
                <TransformWrapper
                  initialScale={1}
                  minScale={0.1}
                  maxScale={5}
                  centerOnInit={true}
                  wheel={{ step: 0.1 }}
                >
                  {({ zoomIn, zoomOut, resetTransform, centerView, state = { scale: 1 } }) => (
                    <div className="w-full h-full relative">
                      <AutoCenter centerView={centerView} diagramCode={diagramCode} />
                      {/* Zoom controls */}
                      <div className="absolute left-6 bottom-32 glass-panel rounded-xl p-1.5 flex flex-col gap-1 z-20 shadow-lg">
                        <button onClick={() => zoomIn(0.25)} className="icon-btn px-2 py-2" title="Zoom In">
                          <span className="material-symbols-outlined text-[20px]">add</span>
                        </button>
                        <div className="h-[1px] w-6 bg-slate-200 dark:bg-border-dark mx-auto"></div>
                        <div className="py-1 flex justify-center items-center">
                          <span className="text-[10px] font-bold text-slate-500 w-8 text-center">{Math.round((state?.scale || 1) * 100)}%</span>
                        </div>
                        <div className="h-[1px] w-6 bg-slate-200 dark:bg-border-dark mx-auto"></div>
                        <button onClick={() => zoomOut(0.25)} className="icon-btn px-2 py-2" title="Zoom Out">
                          <span className="material-symbols-outlined text-[20px]">remove</span>
                        </button>
                        <div className="h-[1px] w-6 bg-slate-200 dark:bg-border-dark mx-auto"></div>
                        <button onClick={() => centerView(1, 400)} className="icon-btn px-2 py-2" title="Reset View">
                          <span className="material-symbols-outlined text-[20px]">crop_free</span>
                        </button>
                      </div>

                      <TransformComponent wrapperClass="!w-full !h-full" contentClass="!w-full !h-full flex items-center justify-center p-20">
                        {selectedFormat === "mermaid" ? (
                          <Mermaid chart={diagramCode} darkMode={darkMode} onNodeClick={handleNodeClick} />
                        ) : (
                          <KrokiViewer code={diagramCode} format={selectedFormat} />
                        )}
                      </TransformComponent>
                    </div>
                  )}
                </TransformWrapper>

                {/* Visual Editor Modal */}
                <AnimatePresence>
                  {editNodeData && (
                    <motion.div
                      key="node-editor-modal"
                      initial={{ scale: 0.9, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.9, opacity: 0 }}
                      className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[100] glass-panel p-5 rounded-2xl shadow-2xl min-w-[320px] max-w-[400px] border border-primary/30 backdrop-blur-xl"
                      onMouseDownCapture={(e) => e.stopPropagation()}
                      onWheelCapture={(e) => e.stopPropagation()}
                      onTouchStartCapture={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center gap-2 mb-3">
                        <span className="material-symbols-outlined text-primary text-[18px]">edit_note</span>
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white">Quick Node Editor</h4>
                      </div>
                      <p className="text-[10px] text-slate-500 mb-2 uppercase tracking-wide truncate max-w-full">Original: {editNodeData.originalText}</p>
                      <input
                        autoFocus
                        className="w-full bg-white dark:bg-[#09090b] border border-slate-200 dark:border-border-dark rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 mb-4 text-slate-900 dark:text-slate-100 placeholder:text-slate-500"
                        value={editNodeData.newText}
                        placeholder="Enter new label name..."
                        onChange={e => setEditNodeData({ ...editNodeData, newText: e.target.value })}
                        onKeyDown={e => {
                          if (e.key === 'Enter') applyNodeEdit();
                          if (e.key === 'Escape') setEditNodeData(null);
                        }}
                      />
                      <div className="flex gap-2 justify-end">
                        <button onClick={() => setEditNodeData(null)} className="px-4 py-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white rounded-lg transition-colors">Cancel</button>
                        <button onClick={applyNodeEdit} className="px-4 py-1.5 text-xs bg-primary text-white rounded-lg hover:bg-primary-hover font-bold transition-all shadow-glow">Apply</button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Drawer for Live Editor */}
              <AnimatePresence>
                {showCode && (
                  <motion.div
                    key="live-source-drawer"
                    initial={{ x: 480, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    exit={{ x: 480, opacity: 0 }}
                    transition={{ type: "spring", damping: 25, stiffness: 200 }}
                    className="absolute md:relative right-0 w-full md:w-[480px] h-full shrink-0 border-l border-border-light dark:border-border-dark bg-white dark:bg-[#09090b] shadow-[0_0_50px_rgba(0,0,0,0.1)] dark:shadow-[0_0_50px_rgba(0,0,0,0.5)] z-40 flex flex-col"
                  >
                    <div className="h-[60px] shrink-0 border-b border-border-light dark:border-border-dark flex items-center justify-between px-5 bg-slate-50 dark:bg-surface-dark">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                          <span className="material-symbols-outlined text-[18px]">terminal</span>
                        </div>
                        <span className="text-sm font-bold tracking-tight">Source Syntax</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            navigator.clipboard.writeText(diagramCode);
                            showToast("Code copied to clipboard!", "success");
                          }}
                          className="icon-btn text-xs font-semibold px-2 py-1.5 flex items-center gap-1 hover:text-primary"
                        >
                          <span className="material-symbols-outlined text-[16px]">content_copy</span> Copy
                        </button>
                        <button onClick={() => setShowCode(false)} className="icon-btn">
                          <span className="material-symbols-outlined text-[18px]">close</span>
                        </button>
                      </div>
                    </div>
                    <div className="flex-1 relative">
                      <CodeEditor value={diagramCode} onChange={handleCodeChange} minHeight="100%" />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Floating Re-prompt bar */}
              {!showCode && (
                <div className="absolute bottom-6 md:bottom-8 left-0 right-0 w-full flex justify-center px-4 md:px-6 z-20 pointer-events-none animate-fade-in-up">
                  <div className="glass-panel w-full max-w-3xl p-2 rounded-[20px] flex sm:flex-row shadow-xl focus-within:ring-2 ring-primary/30 transition-all pointer-events-auto items-center">
                    <input
                      className="flex-1 w-full min-w-0 bg-transparent border-none focus:outline-none text-sm pl-4 pr-2 py-3 text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
                      placeholder="Add component or logic..."
                      value={prompt}
                      onChange={(e) => setPrompt(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") generateDiagram(e);
                      }}
                    />
                    <button
                      onClick={generateDiagram}
                      disabled={loading || !prompt.trim()}
                      className="shrink-0 bg-primary text-white rounded-xl px-4 py-2 flex items-center justify-center gap-2 text-xs font-bold hover:bg-primary-hover disabled:opacity-60 transition-colors shadow-glow"
                    >
                      {loading ? "..." : <span className="material-symbols-outlined text-[18px]">arrow_upward</span>}
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          )
          }
        </main >

        {/* Right Sidebar Overlay */}
        {
          showRightSidebar && (
            <div
              className="fixed inset-0 bg-slate-900/40 dark:bg-black/60 z-30 md:hidden backdrop-blur-sm"
              onClick={() => setShowRightSidebar(false)}
            ></div>
          )
        }

        {/* Right Sidebar - Properties & AI Tools */}
        <aside className={`absolute md:relative right-0 shrink-0 transition-all duration-300 ease-in-out border-l border-border-light dark:border-border-dark bg-white/95 dark:bg-surface-dark/95 md:bg-white/40 md:dark:bg-surface-dark/40 backdrop-blur-md flex flex-col z-40 overflow-hidden h-full ${showRightSidebar
          ? 'w-[85vw] md:w-[320px] translate-x-0 opacity-100 shadow-2xl md:shadow-none'
          : 'w-[85vw] md:w-[320px] translate-x-full md:translate-x-0 md:-mr-[320px] opacity-0 md:opacity-100 shadow-none'
          }`}>
          <div className="w-full h-full overflow-y-auto pt-6 flex flex-col font-medium hide-scrollbar">
            {/* Properties */}
            <div className="px-5 mb-8">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">
                  Properties
                </h3>
                <button onClick={() => setShowRightSidebar(false)} className="md:hidden icon-btn p-1 -mt-1 -mr-2">
                  <span className="material-symbols-outlined text-[16px]">close</span>
                </button>
              </div>
              <div className="glass-panel p-4 rounded-2xl flex flex-col gap-3 shadow-inner">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-500">Structure</span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100 bg-slate-100 dark:bg-border-dark px-2.5 py-1 rounded-md text-xs">{currentTypeMeta?.label || "-"}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-500">Renderer</span>
                  <span className="font-semibold text-primary bg-primary/10 px-2.5 py-1 rounded-md text-xs">{currentFormatMeta?.label || "-"}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-500">State</span>
                  <span className="font-semibold text-emerald-500 flex items-center gap-1.5 text-xs">
                    <span className="status-dot"></span>
                    {selectedFormat && diagramCode ? "Live Sync" : (loading ? "Generating..." : "Idle")}
                  </span>
                </div>
              </div>
            </div>

            {/* AI Custom Chat */}
            <div className="px-5 mb-8">
              <h3 className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-3 flex items-center gap-2">
                <span className="material-symbols-outlined text-[14px] text-primary">auto_awesome</span>
                Interactive AI Revision
              </h3>
              <div className="bg-white dark:bg-[#09090b] border border-slate-200 dark:border-border-dark p-1 rounded-2xl flex flex-col focus-within:border-primary transition-colors shadow-sm">
                <textarea
                  rows={3}
                  className="w-full bg-transparent p-3 text-xs focus:outline-none resize-none placeholder:text-slate-400 text-slate-800 dark:text-slate-200"
                  placeholder="E.g., Can you add a Redis Cache layer between the API and Auth Service?"
                  value={customRefinePrompt}
                  onChange={e => setCustomRefinePrompt(e.target.value)}
                  disabled={!diagramCode || refineLoading}
                />
                <div className="flex justify-end p-1">
                  <button
                    disabled={!diagramCode || !customRefinePrompt.trim() || refineLoading}
                    onClick={() => refineDiagram("custom", customRefinePrompt)}
                    className="bg-primary hover:bg-primary-hover disabled:opacity-50 text-white rounded-xl px-4 py-1.5 text-xs font-bold transition-colors flex items-center gap-2"
                  >
                    {refineLoading === 'custom' ? "Revising..." : "Apply Edit"}
                  </button>
                </div>
              </div>
            </div>

            {/* AI Tools */}
            <div className="px-5 pb-6">
              <h3 className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-3">
                Quick AI Operations
              </h3>
              <div className="flex flex-col gap-2">
                <button
                  onClick={() => refineDiagram("improve")}
                  disabled={!diagramCode || refineLoading}
                  className="tool-btn group"
                >
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white mb-0.5">Refine Connections</h4>
                    <p className="text-[11px] text-slate-500 font-normal">Auto-fix logic bugs</p>
                  </div>
                  <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-border-dark text-slate-400 group-hover:text-primary group-hover:bg-primary/10 flex items-center justify-center transition-all duration-300 shadow-sm group-hover:shadow-md">
                    <span className={`material-symbols-outlined text-[18px] ${refineLoading === 'improve' ? 'animate-spin' : ''}`}>
                      {refineLoading === 'improve' ? 'cyclone' : 'model_training'}
                    </span>
                  </div>
                </button>

                <button
                  onClick={() => refineDiagram("expand")}
                  disabled={!diagramCode || refineLoading}
                  className="tool-btn group"
                >
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white mb-0.5">Enhance Depth</h4>
                    <p className="text-[11px] text-slate-500 font-normal">Add inferred details</p>
                  </div>
                  <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-border-dark text-slate-400 group-hover:text-primary group-hover:bg-primary/10 flex items-center justify-center transition-all duration-300 shadow-sm group-hover:shadow-md">
                    <span className={`material-symbols-outlined text-[18px] ${refineLoading === 'expand' ? 'animate-spin' : ''}`}>
                      {refineLoading === 'expand' ? 'cyclone' : 'view_cozy'}
                    </span>
                  </div>
                </button>

                <button
                  onClick={() => refineDiagram("restyle")}
                  disabled={!diagramCode || refineLoading}
                  className="tool-btn group"
                >
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white mb-0.5">Beautify Layout</h4>
                    <p className="text-[11px] text-slate-500 font-normal">Optimize nodes & styles</p>
                  </div>
                  <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-border-dark text-slate-400 group-hover:text-primary group-hover:bg-primary/10 flex items-center justify-center transition-all duration-300 shadow-sm group-hover:shadow-md">
                    <span className={`material-symbols-outlined text-[18px] ${refineLoading === 'restyle' ? 'animate-spin' : ''}`}>
                      {refineLoading === 'restyle' ? 'cyclone' : 'format_paint'}
                    </span>
                  </div>
                </button>
              </div>
            </div>
          </div>
        </aside>

        {/* Hotkeys Modal */}
        <AnimatePresence>
          {showHotkeys && (
            <motion.div key="hotkeys-overlay" className="absolute inset-0 z-[110] flex items-center justify-center p-4">
              <motion.div
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowHotkeys(false)}
              ></motion.div>
              <motion.div
                initial={{ scale: 0.9, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.9, opacity: 0, y: 20 }}
                className="w-full max-w-md bg-white dark:bg-surface-dark border border-slate-200 dark:border-border-dark rounded-3xl shadow-2xl relative z-10 overflow-hidden"
              >
                <div className="px-6 py-5 border-b border-slate-100 dark:border-border-dark flex justify-between items-center bg-slate-50 dark:bg-[#09090b]">
                  <h3 className="font-bold text-lg text-slate-900 dark:text-white flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary">keyboard</span>
                    Keyboard Shortcuts
                  </h3>
                  <button onClick={() => setShowHotkeys(false)} className="icon-btn p-1"><span className="material-symbols-outlined text-sm">close</span></button>
                </div>
                <div className="p-6 flex flex-col gap-4">
                  <div className="flex justify-between items-center border-b border-dashed border-slate-200 dark:border-border-dark pb-3">
                    <span className="text-sm text-slate-600 dark:text-slate-300">Generate Diagram</span>
                    <div className="flex gap-1">
                      <kbd className="kb-key">Ctrl / Cmd</kbd>
                      <kbd className="kb-key">Enter</kbd>
                    </div>
                  </div>
                  <div className="flex justify-between items-center border-b border-dashed border-slate-200 dark:border-border-dark pb-3">
                    <span className="text-sm text-slate-600 dark:text-slate-300">Toggle Live Source Panel</span>
                    <div className="flex gap-1">
                      <kbd className="kb-key">Ctrl / Cmd</kbd>
                      <kbd className="kb-key">\</kbd>
                    </div>
                  </div>
                  <div className="flex justify-between items-center pb-1">
                    <span className="text-sm text-slate-600 dark:text-slate-300">Close Modals</span>
                    <div className="flex gap-1">
                      <kbd className="kb-key">Esc</kbd>
                    </div>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Floating History Overlay */}
        <AnimatePresence>
          {showHistory && (
            <motion.div key="history-overlay" className="absolute inset-0 z-[100] flex justify-end">
              <motion.div
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="absolute inset-0 bg-slate-900/40 dark:bg-[#000000]/60 backdrop-blur-sm" onClick={() => setShowHistory(false)}></motion.div>
              <motion.div
                initial={{ x: 400, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 400, opacity: 0 }} transition={{ type: "spring", damping: 25, stiffness: 200 }}
                className="relative w-[420px] max-w-[90vw] h-full bg-white dark:bg-[#09090b] border-l border-slate-200 dark:border-border-dark flex flex-col shadow-2xl">
                <div className="px-6 py-5 border-b border-slate-200 dark:border-border-dark flex justify-between items-center bg-slate-50 dark:bg-surface-dark">
                  <div className="flex items-center gap-3 text-slate-900 dark:text-white">
                    <span className="material-symbols-outlined">history</span>
                    <h2 className="text-sm font-bold tracking-tight">Timeline</h2>
                  </div>
                  <button onClick={() => setShowHistory(false)} className="icon-btn">
                    <span className="material-symbols-outlined">close</span>
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-white dark:bg-[#09090b]">
                  {history.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full text-slate-400">
                      <span className="material-symbols-outlined text-5xl mb-4 opacity-50">auto_stories</span>
                      <p className="text-sm font-medium">Your design journey awaits.</p>
                    </div>
                  ) : (
                    history.map((item, idx) => (
                      <div
                        key={item.id || idx}
                        onClick={() => {
                          setDiagramCode(item.code);
                          setPrompt(item.prompt || "");
                          if (item.type) setSelectedType(item.type);
                          if (item.format) setSelectedFormat(item.format);
                          setShowHistory(false);
                        }}
                        className="group p-4 bg-slate-50 dark:bg-surface-dark border border-slate-200 dark:border-border-dark rounded-2xl cursor-pointer hover:border-primary/40 focus:border-primary/40 dark:hover:border-primary/40 hover:bg-primary/5 transition-all relative overflow-hidden shadow-sm hover:shadow-md"
                      >
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            const updated = history.filter((h) => h.id !== item.id);
                            setHistory(updated);
                            localStorage.setItem("diagram_history", JSON.stringify(updated));
                          }}
                          className="absolute right-3 top-3 p-1.5 text-red-500 bg-red-50 dark:bg-red-500/10 hover:bg-red-500 hover:text-white rounded-lg opacity-0 group-hover:opacity-100 transition-all shadow-sm"
                          title="Delete record"
                        >
                          <span className="material-symbols-outlined text-sm">delete</span>
                        </button>

                        <div className="flex justify-between items-start mb-3">
                          <div className="flex gap-2 items-center">
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-200 dark:bg-border-dark text-slate-600 dark:text-slate-300">
                              {item.format || "mermaid"}
                            </span>
                            <span className="text-[10px] text-slate-400 font-medium">{item.date}</span>
                          </div>
                        </div>

                        <p className="text-sm text-slate-900 dark:text-slate-100 font-medium line-clamp-2 leading-relaxed">
                          {item.prompt || "Auto-generated rendering"}
                        </p>
                      </div>
                    ))
                  )}
                </div>

                {history.length > 0 && (
                  <div className="p-5 border-t border-border-light dark:border-border-dark bg-slate-50 dark:bg-surface-dark">
                    <button
                      onClick={() => {
                        if (window.confirm("Permenantly erase your timeline?")) {
                          setHistory([]);
                          localStorage.removeItem("diagram_history");
                        }
                      }}
                      className="w-full py-3 flex justify-center items-center gap-2 text-sm font-bold text-red-600 dark:text-red-400 bg-red-100 dark:bg-red-500/10 hover:bg-red-200 dark:hover:bg-red-500/20 rounded-xl transition-all"
                    >
                      <span className="material-symbols-outlined text-[18px]">delete_sweep</span>
                      Clear Timeline
                    </button>
                  </div>
                )}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div >
      <ToastContainer toasts={toasts} />
    </div >
  );
}
