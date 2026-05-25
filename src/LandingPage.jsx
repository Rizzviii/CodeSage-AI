import { useEffect, useRef, useState } from "react";

const FEATURES = [
  { icon:"ti-list-details",  label:"Line-by-Line",   desc:"Every line explained in plain language",       color:"#38bdf8" },
  { icon:"ti-player-play",   label:"Dry Run",         desc:"Step-by-step execution trace with variables",  color:"#4ade80" },
  { icon:"ti-bug",           label:"Bug Detect",      desc:"Find every bug, risk and code smell",          color:"#f87171" },
  { icon:"ti-cpu",           label:"Algorithm",       desc:"Detect algorithms with Big-O complexity",      color:"#c084fc" },
  { icon:"ti-file-code",     label:"Pseudocode",      desc:"Convert code to plain English flowcharts",     color:"#fbbf24" },
  { icon:"ti-school",        label:"Viva Prep",       desc:"12 exam Q&As at Easy / Medium / Hard",         color:"#22d3ee" },
  { icon:"ti-alert-triangle",label:"Error Translator",desc:"Cryptic errors explained in human language",   color:"#fb923c" },
  { icon:"ti-sitemap",       label:"Paradigm",        desc:"Detect OOP, Functional, Procedural & more",    color:"#a78bfa" },
  { icon:"ti-package",       label:"Dependencies",    desc:"Every import explained with alternatives",     color:"#34d399" },
  { icon:"ti-terminal-2",    label:"I/O Simulator",   desc:"Simulate inputs and trace outputs live",       color:"#2dd4bf" },
  { icon:"ti-notebook",      label:"Generate Notes",  desc:"Exam-ready study notes and cheatsheets",       color:"#f472b6" },
  { icon:"ti-brand-github",  label:"Repo Explain",    desc:"Upload a project ZIP and understand it all",   color:"#94a3b8" },
];

const LANGS = ["Python","JavaScript","TypeScript","Java","C++","Go","Rust","Swift","Kotlin","SQL","Bash","Haskell"];

export default function LandingPage({ onEnter }) {
  const [entered, setEntered]   = useState(false);
  const [sliding, setSliding]   = useState(false);
  const [visible, setVisible]   = useState(false);
  const [codeIdx, setCodeIdx]   = useState(0);
  const canvasRef = useRef(null);

  // Particle canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let W = canvas.width  = window.innerWidth;
    let H = canvas.height = window.innerHeight;
    const resize = () => { W = canvas.width = window.innerWidth; H = canvas.height = window.innerHeight; };
    window.addEventListener("resize", resize);

    const particles = Array.from({ length: 80 }, () => ({
      x: Math.random() * W, y: Math.random() * H,
      vx: (Math.random() - 0.5) * 0.4, vy: (Math.random() - 0.5) * 0.4,
      r: Math.random() * 1.5 + 0.5,
      alpha: Math.random() * 0.5 + 0.1,
      color: Math.random() > 0.5 ? "#38bdf8" : "#c084fc",
    }));

    let raf;
    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      particles.forEach(p => {
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0) p.x = W; if (p.x > W) p.x = 0;
        if (p.y < 0) p.y = H; if (p.y > H) p.y = 0;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.alpha;
        ctx.fill();
      });
      // Draw connecting lines
      ctx.globalAlpha = 1;
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const dist = Math.sqrt(dx*dx + dy*dy);
          if (dist < 120) {
            ctx.beginPath();
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            ctx.strokeStyle = "#38bdf8";
            ctx.globalAlpha = (1 - dist/120) * 0.08;
            ctx.lineWidth = 0.5;
            ctx.stroke();
          }
        }
      }
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", resize); };
  }, []);

  // Fade in on mount
  useEffect(() => { setTimeout(() => setVisible(true), 100); }, []);

  // Cycle language badge
  useEffect(() => {
    const t = setInterval(() => setCodeIdx(i => (i + 1) % LANGS.length), 1800);
    return () => clearInterval(t);
  }, []);

  const handleEnter = () => {
    setSliding(true);
    setTimeout(() => { setEntered(true); onEnter(); }, 900);
  };

  return (
    <div style={{
      position:"fixed", inset:0, zIndex:1000,
      background:"#070710",
      fontFamily:"'Plus Jakarta Sans','Segoe UI',sans-serif",
      overflow:"auto",
      transform: sliding ? "translateY(-100%)" : "translateY(0)",
      transition: sliding ? "transform 0.9s cubic-bezier(0.76,0,0.24,1)" : "none",
      opacity: visible ? 1 : 0,
      transitionProperty: sliding ? "transform" : "opacity",
      transitionDuration: sliding ? "0.9s" : "0.6s",
    }}>

      {/* Particle canvas */}
      <canvas ref={canvasRef} style={{ position:"absolute", inset:0, pointerEvents:"none" }} />

      {/* Radial glow blobs */}
      <div style={{ position:"absolute", top:"-20%", left:"-10%", width:600, height:600, borderRadius:"50%", background:"radial-gradient(circle, rgba(124,58,237,0.12) 0%, transparent 70%)", pointerEvents:"none" }} />
      <div style={{ position:"absolute", bottom:"-20%", right:"-10%", width:700, height:700, borderRadius:"50%", background:"radial-gradient(circle, rgba(14,165,233,0.10) 0%, transparent 70%)", pointerEvents:"none" }} />

      {/* HERO */}
      <div style={{ position:"relative", zIndex:2, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", minHeight:"100vh", padding:"40px 24px 80px", textAlign:"center" }}>

        {/* Logo */}
        <div style={{ marginBottom:28, display:"flex", alignItems:"center", gap:16 }}>
          <div style={{ width:56, height:56, borderRadius:16, background:"linear-gradient(135deg,#7c3aed,#0ea5e9)", display:"flex", alignItems:"center", justifyContent:"center", boxShadow:"0 0 32px rgba(124,58,237,0.4)" }}>
            <i className="ti ti-brain" style={{ fontSize:30, color:"white" }} />
          </div>
          <div style={{ textAlign:"left" }}>
            <div style={{ fontSize:32, fontWeight:800, letterSpacing:"-1px", background:"linear-gradient(90deg,#c084fc,#38bdf8,#4ade80)", WebkitBackgroundClip:"text", WebkitTextFillColor:"transparent", lineHeight:1 }}>
              CodeSage AI
            </div>
            <div style={{ fontSize:11, color:"#475569", letterSpacing:"2px", textTransform:"uppercase", marginTop:4, fontWeight:500 }}>
              Advanced Code Intelligence
            </div>
          </div>
        </div>

        {/* Headline */}
        <h1 style={{ fontSize:"clamp(36px,6vw,72px)", fontWeight:800, lineHeight:1.1, margin:"0 0 20px", letterSpacing:"-2px", maxWidth:800 }}>
          <span style={{ color:"#f1f5f9" }}>Understand Any Code</span>
          <br />
          <span style={{ background:"linear-gradient(90deg,#c084fc,#38bdf8)", WebkitBackgroundClip:"text", WebkitTextFillColor:"transparent" }}>
            Instantly.
          </span>
        </h1>

        {/* Subheadline */}
        <p style={{ fontSize:"clamp(15px,2vw,19px)", color:"#64748b", maxWidth:560, lineHeight:1.7, margin:"0 0 36px", fontWeight:400 }}>
          Paste any code and get line-by-line explanations, dry runs, bug detection, viva prep, and more — powered by AI, completely free.
        </p>

        {/* Language ticker */}
        <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:40, background:"#0d0d1a", border:"1px solid #1e1e3a", borderRadius:100, padding:"8px 18px" }}>
          <span style={{ fontSize:12, color:"#475569", fontWeight:500 }}>Supports</span>
          <span style={{ fontSize:13, color:"#38bdf8", fontWeight:700, minWidth:90, textAlign:"center", transition:"all 0.3s" }}>
            {LANGS[codeIdx]}
          </span>
          <span style={{ fontSize:12, color:"#475569", fontWeight:500 }}>+ 22 more languages</span>
        </div>

        {/* CTA Button */}
        <button
          onClick={handleEnter}
          style={{
            background:"linear-gradient(135deg,#7c3aed,#0ea5e9)",
            color:"white", border:"none", borderRadius:14,
            padding:"16px 48px", fontSize:17, fontWeight:700,
            cursor:"pointer", letterSpacing:"-0.3px",
            boxShadow:"0 0 40px rgba(124,58,237,0.4), 0 8px 32px rgba(0,0,0,0.4)",
            transition:"all 0.2s",
            display:"flex", alignItems:"center", gap:10,
            fontFamily:"'Plus Jakarta Sans',sans-serif",
          }}
          onMouseEnter={e => { e.currentTarget.style.transform="scale(1.04)"; e.currentTarget.style.boxShadow="0 0 60px rgba(124,58,237,0.6), 0 12px 40px rgba(0,0,0,0.5)"; }}
          onMouseLeave={e => { e.currentTarget.style.transform="scale(1)"; e.currentTarget.style.boxShadow="0 0 40px rgba(124,58,237,0.4), 0 8px 32px rgba(0,0,0,0.4)"; }}
        >
          <i className="ti ti-sparkles" style={{ fontSize:20 }} />
          Launch CodeSage AI
          <i className="ti ti-arrow-right" style={{ fontSize:18 }} />
        </button>

        <p style={{ fontSize:12, color:"#334155", marginTop:14, fontWeight:500 }}>
          Free · No signup · Works instantly
        </p>

        {/* Feature grid */}
        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))", gap:12, maxWidth:900, width:"100%", marginTop:64 }}>
          {FEATURES.map((f, i) => (
            <div key={i} style={{
              background:"#0a0a18", border:`1px solid ${f.color}20`,
              borderRadius:12, padding:"14px 16px",
              display:"flex", alignItems:"center", gap:10,
              transition:"all 0.2s",
            }}
              onMouseEnter={e => { e.currentTarget.style.borderColor=`${f.color}60`; e.currentTarget.style.background="#0d0d1a"; }}
              onMouseLeave={e => { e.currentTarget.style.borderColor=`${f.color}20`; e.currentTarget.style.background="#0a0a18"; }}
            >
              <div style={{ width:32, height:32, borderRadius:8, background:`${f.color}15`, display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
                <i className={`ti ${f.icon}`} style={{ fontSize:16, color:f.color }} />
              </div>
              <div style={{ textAlign:"left" }}>
                <div style={{ fontSize:12, fontWeight:700, color:"#e2e8f0", lineHeight:1.2 }}>{f.label}</div>
                <div style={{ fontSize:10, color:"#475569", lineHeight:1.4, marginTop:2 }}>{f.desc}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Bottom hint */}
        <div style={{ marginTop:48, display:"flex", alignItems:"center", gap:8, color:"#334155", fontSize:12 }}>
          <i className="ti ti-lock" style={{ fontSize:14, color:"#475569" }} />
          <span>API key secured · No data stored · Runs in your browser</span>
        </div>
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
        @import url('https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@latest/tabler-icons.min.css');
      `}</style>
    </div>
  );
}
