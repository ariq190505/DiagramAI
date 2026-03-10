import React from "react";
import { motion } from "framer-motion";

export default function LandingPage({ onGetStarted }) {
    const features = [
        {
            icon: "psychology",
            title: "1. Type Your Idea",
            desc: "Simply describe your system architecture, flowchart, or database schema using natural language."
        },
        {
            icon: "smart_toy",
            title: "2. AI Generation",
            desc: "Our advanced AI instantly converts your text into a perfectly structured diagram code."
        },
        {
            icon: "draw",
            title: "3. Refine & Render",
            desc: "Use interactive tools to tweak connections, switch engines (Mermaid/PlantUML), and export in HD."
        }
    ];

    return (
        <div className="h-screen w-full overflow-y-auto overflow-x-hidden flex flex-col font-sans bg-slate-50 dark:bg-[#09090b] relative text-slate-900 dark:text-white">
            <div className="bg-noise fixed inset-0 z-0 pointer-events-none opacity-40 mix-blend-overlay"></div>

            {/* Decorative Blur Backgrounds */}
            <div className="fixed top-[-10%] -left-32 w-[500px] h-[500px] bg-primary/20 rounded-full blur-[120px] pointer-events-none"></div>
            <div className="fixed bottom-[-10%] -right-32 w-[500px] h-[500px] bg-accent/20 rounded-full blur-[120px] pointer-events-none"></div>

            {/* Navbar Minimalish */}
            <nav className="w-full px-8 py-6 flex items-center justify-between relative z-20">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary shadow-sm border border-primary/20">
                        <span className="material-symbols-outlined text-2xl">account_tree</span>
                    </div>
                    <span className="font-extrabold text-xl tracking-tight">AI Diagram Studio</span>
                </div>
                <button
                    onClick={onGetStarted}
                    className="text-sm font-bold px-6 py-2.5 rounded-full bg-slate-900 text-white dark:bg-white dark:text-slate-900 hover:scale-105 transition-transform shadow-lg"
                >
                    Open App
                </button>
            </nav>

            {/* Hero Section */}
            <main className="flex-1 flex flex-col items-center justify-center px-6 py-20 text-center relative z-10 w-full max-w-5xl mx-auto mt-10">
                <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: 20 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    transition={{ duration: 0.6, ease: "easeOut" }}
                    className="flex flex-col items-center"
                >
                    <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/50 dark:bg-white/5 border border-slate-200 dark:border-white/10 backdrop-blur-md mb-8 shadow-sm">
                        <span className="flex h-2 w-2 relative">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
                        </span>
                        <span className="text-xs font-bold uppercase tracking-widest text-slate-600 dark:text-slate-300">V2.0 is Live • Smarter & Faster</span>
                    </div>

                    <h1 className="text-5xl md:text-7xl lg:text-[80px] font-extrabold tracking-tighter mb-6 leading-[1.1]">
                        Visualizing Logic,<br />
                        <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-blue-500 to-accent">
                            Powered by AI.
                        </span>
                    </h1>

                    <p className="text-lg md:text-2xl text-slate-600 dark:text-slate-400 mb-12 max-w-2xl leading-relaxed font-medium">
                        Turn your complex descriptions into professional, production-ready architectures instantly using state-of-the-art language models.
                    </p>

                    <motion.button
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={onGetStarted}
                        className="group relative px-10 py-5 bg-primary text-white rounded-[20px] font-bold text-xl overflow-hidden shadow-[0_0_50px_rgba(59,130,246,0.4)] transition-all hover:bg-primary-hover border border-white/20"
                    >
                        <div className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:animate-[shimmer_1.5s_infinite]"></div>
                        <span className="relative flex items-center gap-3">
                            Start Designing Now <span className="material-symbols-outlined group-hover:translate-x-1 transition-transform">arrow_forward</span>
                        </span>
                    </motion.button>
                </motion.div>
            </main>

            {/* How it Works / Information Section */}
            <section className="relative z-10 w-full max-w-6xl mx-auto px-6 py-24 border-t border-slate-200/50 dark:border-white/5">
                <div className="text-center mb-16">
                    <h2 className="text-3xl md:text-4xl font-extrabold mb-4">How It Works</h2>
                    <p className="text-slate-500 dark:text-slate-400">Generate complex diagrams in three simple steps without writing a single line of code.</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                    {features.map((feat, idx) => (
                        <motion.div
                            key={idx}
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            transition={{ delay: idx * 0.2 }}
                            className="bg-white/40 dark:bg-[#09090b]/40 backdrop-blur-2xl border border-white/60 dark:border-white/10 p-8 rounded-[32px] shadow-glass-light dark:shadow-glass-dark hover:-translate-y-2 transition-transform duration-500 cursor-default"
                        >
                            <div className="w-14 h-14 bg-primary/10 dark:bg-primary/20 text-primary rounded-2xl flex items-center justify-center mb-6 shadow-inner ring-1 ring-primary/20">
                                <span className="material-symbols-outlined text-3xl">{feat.icon}</span>
                            </div>
                            <h3 className="text-xl font-bold mb-3">{feat.title}</h3>
                            <p className="text-slate-600 dark:text-slate-400 leading-relaxed text-sm">
                                {feat.desc}
                            </p>
                        </motion.div>
                    ))}
                </div>
            </section>

            {/* Footer / Engine list */}
            <footer className="relative z-10 mt-auto py-10 border-t border-slate-200/50 dark:border-white/5 flex flex-col items-center">
                <p className="text-sm font-semibold tracking-widest uppercase text-slate-500 mb-4 opacity-50">Supported Rendering Engines</p>
                <div className="flex flex-wrap justify-center gap-6 md:gap-12 font-bold text-slate-800 dark:text-white/60 text-lg md:text-xl grayscale opacity-70 hover:grayscale-0 hover:opacity-100 transition-all duration-500">
                    <span className="flex items-center gap-2"><span className="material-symbols-outlined text-blue-500">schema</span> Mermaid.js</span>
                    <span className="flex items-center gap-2"><span className="material-symbols-outlined text-green-500">nature</span> PlantUML</span>
                    <span className="flex items-center gap-2"><span className="material-symbols-outlined text-purple-500">architecture</span> D2 Lang</span>
                </div>
            </footer>
        </div>
    );
}
