import { useState, useEffect, useRef, useCallback } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { oneDark } from "@codemirror/theme-one-dark";
import { python } from "@codemirror/lang-python";
import { javascript } from "@codemirror/lang-javascript";
import { java } from "@codemirror/lang-java";
import { cpp } from "@codemirror/lang-cpp";
import { rust } from "@codemirror/lang-rust";
import { go } from "@codemirror/lang-go";
import { sql } from "@codemirror/lang-sql";
import { php } from "@codemirror/lang-php";
import { css } from "@codemirror/lang-css";

// ─────────────────────────────────────────────────────────────────────────────
// API CONFIG
// ─────────────────────────────────────────────────────────────────────────────
const OR_KEY = import.meta.env.VITE_OPENROUTER_KEY || "";
const OR_URL = "https://openrouter.ai/api/v1/chat/completions";
const FREE_MODELS = [
  "openai/gpt-oss-120b:free",
  "openai/gpt-oss-20b:free",
  "nvidia/nemotron-3-super-120b-a12b:free",
  "google/gemma-4-31b-it:free",
  "google/gemma-4-26b-a4b-it:free",
  "meta-llama/llama-3.3-70b-instruct:free",
  "meta-llama/llama-3.2-3b-instruct:free",
  "nousresearch/hermes-3-llama-3.1-405b:free",
  "deepseek/deepseek-v4-flash:free",
  "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
];

// ─────────────────────────────────────────────────────────────────────────────
// CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────
const LANGUAGES = [
  "Python","JavaScript","TypeScript","Java","C","C++","C#","Go","Rust","PHP",
  "Swift","Kotlin","SQL","Bash","Assembly","HTML/CSS","R","MATLAB","Dart",
  "Scala","Lua","Perl","Haskell",
];
const LEVELS = ["Beginner","Intermediate","Expert"];
const STYLES = [
  "Teacher Style","Simple English","Technical Docs",
  "Viva Explanation","Child-Friendly","Story Style",
];
const TABS = [
  { id:"explain",    label:"Line-by-Line",   icon:"ti-list-details",   color:"#38bdf8" },
  { id:"dryrun",     label:"Dry Run",         icon:"ti-player-play",    color:"#4ade80" },
  { id:"bugs",       label:"Bug Detect",      icon:"ti-bug",            color:"#f87171" },
  { id:"algorithm",  label:"Algorithm",       icon:"ti-cpu",            color:"#c084fc" },
  { id:"pseudocode", label:"Pseudocode",      icon:"ti-file-code",      color:"#fbbf24" },
  { id:"viva",       label:"Viva Prep",       icon:"ti-school",         color:"#22d3ee" },
  { id:"errors",     label:"Errors",          icon:"ti-alert-triangle", color:"#fb923c" },
  { id:"paradigm",   label:"Paradigm",        icon:"ti-sitemap",        color:"#a78bfa" },
  { id:"deps",       label:"Dependencies",    icon:"ti-package",        color:"#34d399" },
  { id:"iosim",      label:"I/O Simulator",   icon:"ti-terminal-2",     color:"#2dd4bf" },
  { id:"notes",      label:"Generate Notes",  icon:"ti-notebook",       color:"#f472b6" },
  { id:"github",     label:"Repo Explain",    icon:"ti-brand-github",   color:"#94a3b8" },
  { id:"api",        label:"API Explainer",   icon:"ti-plug",           color:"#818cf8" },
];
const EXT_MAP = {
  py:"Python",js:"JavaScript",ts:"TypeScript",java:"Java",c:"C",cpp:"C++",
  cs:"C#",go:"Go",rs:"Rust",php:"PHP",swift:"Swift",kt:"Kotlin",sql:"SQL",
  sh:"Bash",bash:"Bash",asm:"Assembly",s:"Assembly",html:"HTML/CSS",
  css:"HTML/CSS",r:"R",m:"MATLAB",dart:"Dart",scala:"Scala",lua:"Lua",
  pl:"Perl",hs:"Haskell",
};
const EXAMPLE_CODE = `def binary_search(arr, target):
    left, right = 0, len(arr) - 1
    while left <= right:
        mid = (left + right) // 2
        if arr[mid] == target:
            return mid
        elif arr[mid] < target:
            left = mid + 1
        else:
            right = mid - 1
    return -1

# Test
arr = [1, 3, 5, 7, 9, 11, 13]
result = binary_search(arr, 7)
print(f"Element found at index: {result}")`;

// Map language name → CodeMirror extension
function getLangExtension(lang) {
  switch (lang) {
    case "Python":     return python();
    case "JavaScript": return javascript({ jsx: true });
    case "TypeScript": return javascript({ typescript: true, jsx: true });
    case "Java":       return java();
    case "C":
    case "C++":        return cpp();
    case "Rust":       return rust();
    case "Go":         return go();
    case "SQL":        return sql();
    case "PHP":        return php();
    case "HTML/CSS":   return css();
    default:           return javascript();
  }
}

// Onboarding steps
const ONBOARDING = [
  { title:"Paste Your Code", desc:"Drop any code into the editor on the left. Supports 23 languages — or upload a file directly.", icon:"ti-code" },
  { title:"Pick an Analysis Mode", desc:"Use the dropdown to choose what you want: explain, debug, dry run, viva prep, and 9 more modes.", icon:"ti-list-details" },
  { title:"Click Analyze Code", desc:"Hit the button and watch CodeSage AI break down your code in real time. Download results as PDF, DOCX, or TXT.", icon:"ti-sparkles" },
];

// ─────────────────────────────────────────────────────────────────────────────
// PROMPT BUILDER
// ─────────────────────────────────────────────────────────────────────────────
function buildPrompt(tab, code, lang, level, style, userInput) {
  const ctx = `Language: ${lang} | Level: ${level} | Style: ${style}\n\nCode:\n\`\`\`${lang.toLowerCase().replace("/","")}\n${code}\n\`\`\``;
  const p = {
    explain:`You are CodeSage AI. Explain this code line-by-line in "${style}" at "${level}" level.\nFor each logical block, show the code then explain: what it does, variables/types/scope, loops/conditions/functions/classes, memory notes.\nUse rich markdown: ## headers, **bold**, \`inline code\`, code blocks, bullet lists, tables. Be thorough and engaging.\n\n${ctx}`,
    dryrun:`You are CodeSage AI. Perform a complete dry run execution trace.\nShow:\n1. **Initial State** – variable table before execution\n2. **Step-by-step** – numbered steps with variable state tables\n3. **Stack frames** – for every function call, show call stack\n4. **Loop table** – iteration # and all variable values per iteration\n5. **Recursion tree** – ASCII art if recursive\n6. **Memory** – heap/stack allocation notes\n7. **Final Output** – exact program output\nUse tables for variable states, ASCII art for trees/stacks.\n\n${ctx}`,
    bugs:`You are CodeSage AI Bug Detector. Find every potential bug, risk, or code smell.\nFor each issue use: 🔴 CRITICAL | 🟡 WARNING | 🔵 INFO\nInclude: line number + code snippet, issue type, plain-English explanation of WHY it happens, corrected code, prevention tip.\nCheck: infinite loops, null/undefined refs, memory leaks, off-by-one, logic errors, race conditions, type mismatches, security holes, undefined behavior.\nIf code is bug-free, give a full code-quality review with suggestions.\n\n${ctx}`,
    algorithm:`You are CodeSage AI Algorithm Analyst. Detect every algorithm and data structure.\nFor each algorithm found:\n## Algorithm: [Name]\n- **Category** (Sorting/Searching/Graph/DP/Greedy/Backtracking/etc.)\n- **Why used**: reasoning for this choice\n- **Time Complexity**: Best / Average / Worst (with Big-O)\n- **Space Complexity**: Big-O with explanation\n- **How it works**: clear step-by-step\n- **ASCII Visualization** if helpful\n- **Advantages** of this approach\n- **Disadvantages / Limitations**\n- **Alternatives**: 2-3 other algorithms with trade-offs\nAlso identify: design patterns, data structures, paradigm.\n\n${ctx}`,
    pseudocode:`You are CodeSage AI. Convert to pseudocode and plain language.\nProvide:\n1. **High-Level Summary** (2-3 clear sentences)\n2. **Formal Pseudocode** (standard BEGIN/END notation)\n3. **Plain English** walkthrough (as if explaining to a non-programmer)\n4. **Text Flowchart** (use → and boxes drawn in ASCII)\n5. **Key Operations** – each major operation in one plain sentence\nMake it fully language-agnostic.\n\n${ctx}`,
    viva:`You are CodeSage AI Viva Coach. Generate 12 viva Q&As (Easy×4, Medium×4, Hard×4).\nFormat each as:\n**Q[N]**: [Question exactly as an examiner would ask]\n**A**: [Thorough, confident answer with examples]\n💡 **Follow-up**: [Likely next examiner question]\nEasy: code explanation, variable purposes\nMedium: algorithm rationale, complexity, edge cases\nHard: optimization, alternatives, what-if scenarios, real-world use\n\n${ctx}`,
    errors:`You are CodeSage AI Error Translator. Identify all potential errors and translate them to human language.\nFor each error:\n## [Error Name]\n- **Type**: Compile-time / Runtime / Logical\n- **Technical message** – what the compiler/runtime shows\n- **Human explanation** – what it actually means in plain words\n- **Trigger**: when/how it occurs\n- **Fix** – corrected code\n- **Prevention** – how to avoid this class of error\nCover: syntax errors, type errors, null refs, out-of-bounds, stack overflow, division by zero, segmentation faults, etc.\n\n${ctx}`,
    paradigm:`You are CodeSage AI Paradigm Detector. Analyze the programming paradigm(s).\n1. **Primary Paradigm** (OOP / Functional / Procedural / Event-driven / Reactive / Concurrent)\n2. **Evidence** – specific code references proving each paradigm\n3. **Design Patterns** – named patterns detected with explanation\n4. **SOLID Principles** – which are followed / violated with evidence\n5. **Purity Score** – 1-10 with justification\n6. **Improvement Suggestions** – how to write it more idiomatically\n7. **Best practices** observed and violated\n\n${ctx}`,
    deps:`You are CodeSage AI Dependency Analyst. Explain every import, library, and dependency.\nFor each one:\n## [Library/Module Name]\n- **What it is** – one-sentence description\n- **Why used here** – specific purpose in this code\n- **Functions/Methods used** – each with explanation\n- **Quick example** – mini code snippet\n- **Alternatives** – 2-3 libraries with pros/cons\n- **Performance notes** – memory/speed implications\n- **Docs reference** – where to learn more\n\n${ctx}`,
    iosim:`You are CodeSage AI I/O Simulator.\n${userInput?`User-provided test input: ${userInput}`:"Generate 3 test cases: normal, edge case, boundary/large input."}\nFor each test case:\n### Test Case [N]: [Description]\n**Input**: [exact values]\n| Step | Operation | Key Variables | Output So Far |\n|------|-----------|---------------|---------------|\n**Final Output**: [exact]\n**Explanation**: why this output\nAlso simulate: empty input, null/None, max boundary, error-triggering input.\n\n${ctx}`,
    notes:`You are CodeSage AI Notes Generator. Create comprehensive student study notes.\n# 📚 CodeSage Notes\n## 📋 Quick Summary\n## 🎯 Learning Objectives\n## 💡 Key Concepts Explained\n## ⚡ Algorithm & Technique Used\n## 📊 Complexity Analysis (Time + Space)\n## 🔧 Implementation Details & Tricks\n## ⚠️ Common Mistakes & Pitfalls\n## ✅ Best Practices\n## 🔄 5 Practice Questions\n## 📝 Revision Cheatsheet (one-line bullets)\n## 🔗 Related Topics to Study Next\nMake notes student-friendly, comprehensive, exam-ready.\n\n${ctx}`,
    github:`You are CodeSage AI Repository Analyst. The user has provided code or project structure.\nAnalyze and explain:\n## 🏗️ Project Architecture\n## 📁 Folder Structure & Purpose of Each Directory\n## 🛠️ Tech Stack Detected\n## 🔄 Application Workflow (how data flows end-to-end)\n## 🔌 APIs & Endpoints Identified\n## 📦 Key Dependencies & Why They Are Used\n## 🚀 How to Run This Project\n## 💡 Key Design Decisions & Patterns\n\n${ctx}`,
    api:`You are CodeSage AI API Explainer. Analyze this API-related code in detail.\n## 🔌 Endpoint Overview (method, path, purpose)\n## 📨 Request Flow (step-by-step from client to server)\n## 📬 Response Structure (fields, types, status codes)\n## 🔐 Authentication & Authorization mechanism\n## ✅ Input Validation rules\n## 🛡️ Middleware Chain (what runs before/after the handler)\n## ⚠️ Error Handling (what errors are caught and how)\n## 🧪 How to Test This API (curl examples or Postman steps)\n\n${ctx}`,
  };
  return p[tab] || p.explain;
}

function buildFixPrompt(code, lang, bugReport) {
  return `You are CodeSage AI Auto-Fix. The following ${lang} code has bugs identified below.\nReturn ONLY the fully corrected code with no explanation — just the fixed code in a single code block.\n\nOriginal Code:\n\`\`\`${lang.toLowerCase()}\n${code}\n\`\`\`\n\nBugs Found:\n${bugReport}\n\nReturn the fixed code now:`;
}

function buildChatPrompt(code, lang, history, question) {
  const historyText = history.map(m => `${m.role === "user" ? "User" : "CodeSage"}: ${m.content}`).join("\n");
  return `You are CodeSage AI. The user is asking follow-up questions about this ${lang} code.\n\nCode:\n\`\`\`${lang.toLowerCase()}\n${code}\n\`\`\`\n\nConversation so far:\n${historyText}\n\nUser: ${question}\n\nAnswer clearly and concisely using markdown where helpful.`;
}

// ─────────────────────────────────────────────────────────────────────────────
// MARKDOWN RENDERER
// ─────────────────────────────────────────────────────────────────────────────
function CopyCodeBtn({ code, theme }) {
  const [done, setDone] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(code);
    setDone(true); setTimeout(() => setDone(false), 1800);
  };
  const bg = theme === "light" ? "#e2e8f0" : "#1a1a2e";
  const fg = theme === "light" ? "#334155" : "#64748b";
  return (
    <button onClick={copy} style={{ position:"absolute", top:8, right:8, background:bg, border:"none", borderRadius:6, padding:"3px 10px", fontSize:11, color: done ? "#4ade80" : fg, cursor:"pointer", display:"flex", alignItems:"center", gap:4, fontFamily:"'Plus Jakarta Sans',sans-serif", fontWeight:500 }}>
      <i className={`ti ti-${done ? "check" : "copy"}`} style={{ fontSize:12 }} />
      {done ? "Copied" : "Copy"}
    </button>
  );
}

function renderTable(lines, keyBase, theme) {
  const rows = lines
    .filter(l => !/^\|[\s\-:|]+\|$/.test(l.replace(/\s/g, "")))
    .map(l => l.split("|").slice(1, -1).map(c => c.trim()));
  if (!rows.length) return null;
  const isDark = theme !== "light";
  const thSt = { background: isDark ? "#1a1a2e" : "#e2e8f0", color: isDark ? "#38bdf8" : "#0369a1", padding:"7px 12px", textAlign:"left", border: isDark ? "1px solid #2d2d4e" : "1px solid #cbd5e1", fontWeight:600, fontSize:12, whiteSpace:"nowrap" };
  const tdSt = { padding:"6px 12px", border: isDark ? "1px solid #1e1e3a" : "1px solid #e2e8f0", color: isDark ? "#e2e8f0" : "#1e293b", fontSize:12 };
  return (
    <div key={keyBase} style={{ overflowX:"auto", margin:"10px 0", borderRadius:8, border: isDark ? "1px solid #1e1e3a" : "1px solid #e2e8f0" }}>
      <table style={{ borderCollapse:"collapse", width:"100%", minWidth:300 }}>
        <thead><tr>{rows[0].map((c,i) => <th key={i} style={thSt}>{c}</th>)}</tr></thead>
        <tbody>{rows.slice(1).map((row, ri) => (
          <tr key={ri} style={{ background: ri%2===0 ? "transparent" : (isDark ? "#0d0d1a" : "#f8fafc") }}>
            {row.map((c, ci) => <td key={ci} style={tdSt}>{c}</td>)}
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}

function fmtInline(str, theme) {
  const isDark = theme !== "light";
  const parts = [];
  const re = /(\*\*[^*\n]+\*\*|`[^`\n]+`|\*[^*\n]+\*|~~[^~\n]+~~)/g;
  let last = 0, m, ki = 0;
  while ((m = re.exec(str)) !== null) {
    if (m.index > last) parts.push(<span key={ki++}>{str.slice(last, m.index)}</span>);
    const t = m[0];
    if (t.startsWith("**"))      parts.push(<strong key={ki++} style={{ color: isDark ? "#f1f5f9" : "#0f172a", fontWeight:600 }}>{t.slice(2,-2)}</strong>);
    else if (t.startsWith("`"))  parts.push(<code key={ki++} style={{ background: isDark ? "#1a1a2e" : "#e2e8f0", color: isDark ? "#38bdf8" : "#0369a1", padding:"1px 6px", borderRadius:4, fontSize:12, fontFamily:"'Fira Code',monospace" }}>{t.slice(1,-1)}</code>);
    else if (t.startsWith("~~")) parts.push(<del key={ki++} style={{ color:"#64748b" }}>{t.slice(2,-2)}</del>);
    else                         parts.push(<em key={ki++} style={{ color: isDark ? "#94a3b8" : "#475569" }}>{t.slice(1,-1)}</em>);
    last = m.index + t.length;
  }
  if (last < str.length) parts.push(<span key={ki++}>{str.slice(last)}</span>);
  return parts.length ? parts : str;
}

function renderMD(text, theme = "dark") {
  if (!text) return null;
  const isDark = theme !== "light";
  const segments = [];
  const lines = text.split("\n");
  let i = 0;
  while (i < lines.length) {
    if (lines[i].startsWith("```")) {
      const lang = lines[i].slice(3).trim();
      const codeArr = [];
      i++;
      while (i < lines.length && !lines[i].startsWith("```")) { codeArr.push(lines[i]); i++; }
      segments.push({ type:"code", lang, content:codeArr.join("\n") });
      i++;
    } else if (lines[i].startsWith("|")) {
      const tableArr = [];
      while (i < lines.length && lines[i].startsWith("|")) { tableArr.push(lines[i]); i++; }
      segments.push({ type:"table", lines:tableArr });
    } else {
      segments.push({ type:"line", content:lines[i] });
      i++;
    }
  }
  const textColor = isDark ? "#e2e8f0" : "#1e293b";
  const mutedColor = isDark ? "#94a3b8" : "#475569";
  return segments.map((seg, idx) => {
    if (seg.type === "code") return (
      <div key={idx} style={{ margin:"12px 0", borderRadius:10, overflow:"hidden", border: isDark ? "1px solid #1e1e3a" : "1px solid #e2e8f0", position:"relative" }}>
        {seg.lang && <div style={{ background: isDark ? "#1a1a2e" : "#e2e8f0", padding:"4px 14px", fontSize:11, color: isDark ? "#64748b" : "#475569", borderBottom: isDark ? "1px solid #1e1e3a" : "1px solid #cbd5e1", letterSpacing:1 }}>{seg.lang.toUpperCase()}</div>}
        <CopyCodeBtn code={seg.content} theme={theme} />
        <pre style={{ background: isDark ? "#090912" : "#f8fafc", margin:0, padding:"14px 16px", overflow:"auto", fontSize:12.5, fontFamily:"'Fira Code','Courier New',monospace", lineHeight:1.7, color: isDark ? "#e2e8f0" : "#1e293b" }}>
          <code>{seg.content}</code>
        </pre>
      </div>
    );
    if (seg.type === "table") return renderTable(seg.lines, idx, theme);
    const line = seg.content;
    if (line.startsWith("# "))    return <h1 key={idx} style={{ color: isDark ? "#c084fc" : "#7c3aed", fontSize:21, fontWeight:700, margin:"22px 0 10px", borderBottom: isDark ? "1px solid #1e1e3a" : "1px solid #e2e8f0", paddingBottom:8, fontFamily:"'Plus Jakarta Sans',sans-serif" }}>{fmtInline(line.slice(2), theme)}</h1>;
    if (line.startsWith("## "))   return <h2 key={idx} style={{ color: isDark ? "#38bdf8" : "#0369a1", fontSize:17, fontWeight:600, margin:"18px 0 8px", fontFamily:"'Plus Jakarta Sans',sans-serif" }}>{fmtInline(line.slice(3), theme)}</h2>;
    if (line.startsWith("### "))  return <h3 key={idx} style={{ color: isDark ? "#4ade80" : "#16a34a", fontSize:14, fontWeight:600, margin:"14px 0 6px", fontFamily:"'Plus Jakarta Sans',sans-serif" }}>{fmtInline(line.slice(4), theme)}</h3>;
    if (line.startsWith("#### ")) return <h4 key={idx} style={{ color: isDark ? "#fbbf24" : "#d97706", fontSize:13, fontWeight:600, margin:"10px 0 4px", fontFamily:"'Plus Jakarta Sans',sans-serif" }}>{fmtInline(line.slice(5), theme)}</h4>;
    if (line.startsWith("- ") || line.startsWith("* ")) return (
      <div key={idx} style={{ display:"flex", gap:8, margin:"3px 0", paddingLeft:12, alignItems:"flex-start" }}>
        <span style={{ color:"#38bdf8", flexShrink:0, marginTop:2, fontSize:10 }}>●</span>
        <span style={{ color:textColor, lineHeight:1.7 }}>{fmtInline(line.slice(2), theme)}</span>
      </div>
    );
    if (/^\d+\. /.test(line)) {
      const match = line.match(/^(\d+)\. (.*)/);
      if (match) return (
        <div key={idx} style={{ display:"flex", gap:8, margin:"3px 0", paddingLeft:12, alignItems:"flex-start" }}>
          <span style={{ color:"#fbbf24", flexShrink:0, minWidth:20, fontWeight:600, fontSize:12 }}>{match[1]}.</span>
          <span style={{ color:textColor, lineHeight:1.7 }}>{fmtInline(match[2], theme)}</span>
        </div>
      );
    }
    if (line.startsWith("> ")) return (
      <div key={idx} style={{ borderLeft:"3px solid #c084fc", margin:"8px 0", paddingLeft:14, color:mutedColor, fontStyle:"italic", lineHeight:1.7 }}>
        {fmtInline(line.slice(2), theme)}
      </div>
    );
    if (/^[-=]{3,}$/.test(line.trim())) return <hr key={idx} style={{ border:"none", borderTop: isDark ? "1px solid #1e1e3a" : "1px solid #e2e8f0", margin:"14px 0" }} />;
    if (line.trim() === "") return <div key={idx} style={{ height:6 }} />;
    return <p key={idx} style={{ margin:"4px 0", lineHeight:1.75, color:textColor }}>{fmtInline(line, theme)}</p>;
  });
}

// Loading skeleton
function OutputSkeleton({ color }) {
  const bar = (w, h=12, mt=8) => (
    <div style={{ width:w, height:h, background:`${color}15`, borderRadius:6, marginTop:mt, animation:"pulse 1.5s ease-in-out infinite" }} />
  );
  return (
    <div style={{ maxWidth:860, margin:"0 auto", padding:"8px 0" }}>
      {bar("60%", 20, 0)}
      {bar("90%")} {bar("75%")} {bar("85%")}
      <div style={{ height:16 }} />
      {bar("40%", 16)}
      {bar("95%")} {bar("80%")} {bar("70%")} {bar("88%")}
      <div style={{ height:16 }} />
      {bar("50%", 16)}
      {bar("92%")} {bar("65%")} {bar("78%")}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// ONBOARDING TOOLTIP
// ─────────────────────────────────────────────────────────────────────────────
function OnboardingTooltip({ onDone }) {
  const [step, setStep] = useState(0);
  const cur = ONBOARDING[step];
  return (
    <div style={{ position:"fixed", inset:0, zIndex:500, background:"rgba(7,7,16,0.85)", display:"flex", alignItems:"center", justifyContent:"center" }}>
      <div style={{ background:"#0d0d1a", border:"1px solid #1e1e3a", borderRadius:16, padding:"32px 36px", maxWidth:420, width:"90%", boxShadow:"0 24px 64px rgba(0,0,0,0.6)", textAlign:"center" }}>
        <div style={{ width:56, height:56, borderRadius:14, background:"linear-gradient(135deg,#7c3aed,#0ea5e9)", display:"flex", alignItems:"center", justifyContent:"center", margin:"0 auto 20px" }}>
          <i className={`ti ${cur.icon}`} style={{ fontSize:26, color:"white" }} />
        </div>
        <div style={{ fontSize:11, color:"#475569", letterSpacing:"1.5px", textTransform:"uppercase", marginBottom:8, fontFamily:"'Plus Jakarta Sans',sans-serif", fontWeight:600 }}>
          Step {step + 1} of {ONBOARDING.length}
        </div>
        <div style={{ fontSize:20, fontWeight:700, color:"#f1f5f9", marginBottom:12, fontFamily:"'Plus Jakarta Sans',sans-serif" }}>{cur.title}</div>
        <div style={{ fontSize:14, color:"#64748b", lineHeight:1.7, marginBottom:28 }}>{cur.desc}</div>
        <div style={{ display:"flex", gap:8, justifyContent:"center", marginBottom:20 }}>
          {ONBOARDING.map((_, i) => (
            <div key={i} style={{ width: i===step ? 20 : 6, height:6, borderRadius:3, background: i===step ? "#38bdf8" : "#1e1e3a", transition:"all 0.3s" }} />
          ))}
        </div>
        <div style={{ display:"flex", gap:10, justifyContent:"center" }}>
          {step > 0 && (
            <button onClick={() => setStep(s => s-1)} style={{ background:"transparent", border:"1px solid #1e1e3a", color:"#64748b", borderRadius:8, padding:"8px 20px", cursor:"pointer", fontSize:13, fontFamily:"'Plus Jakarta Sans',sans-serif" }}>
              Back
            </button>
          )}
          <button
            onClick={() => step < ONBOARDING.length - 1 ? setStep(s => s+1) : onDone()}
            style={{ background:"linear-gradient(135deg,#7c3aed,#0ea5e9)", border:"none", color:"white", borderRadius:8, padding:"8px 24px", cursor:"pointer", fontSize:13, fontWeight:600, fontFamily:"'Plus Jakarta Sans',sans-serif" }}
          >
            {step < ONBOARDING.length - 1 ? "Next →" : "Get Started"}
          </button>
        </div>
        <button onClick={onDone} style={{ marginTop:14, background:"none", border:"none", color:"#334155", fontSize:12, cursor:"pointer", fontFamily:"'Plus Jakarta Sans',sans-serif" }}>
          Skip tour
        </button>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// HISTORY PANEL
// ─────────────────────────────────────────────────────────────────────────────
function HistoryPanel({ history, onRestore, onClear, onClose, theme }) {
  const isDark = theme !== "light";
  const bg = isDark ? "#0a0a18" : "#ffffff";
  const border = isDark ? "#1e1e3a" : "#e2e8f0";
  const text = isDark ? "#e2e8f0" : "#1e293b";
  const muted = isDark ? "#475569" : "#94a3b8";
  return (
    <div style={{ position:"fixed", right:0, top:0, bottom:0, width:340, background:bg, borderLeft:`1px solid ${border}`, zIndex:200, display:"flex", flexDirection:"column", boxShadow:"-8px 0 32px rgba(0,0,0,0.4)" }}>
      <div style={{ padding:"14px 16px", borderBottom:`1px solid ${border}`, display:"flex", alignItems:"center", justifyContent:"space-between" }}>
        <span style={{ fontSize:14, fontWeight:700, color:text, fontFamily:"'Plus Jakarta Sans',sans-serif" }}>
          <i className="ti ti-history" style={{ marginRight:8, color:"#38bdf8" }} />
          Analysis History
        </span>
        <div style={{ display:"flex", gap:8 }}>
          {history.length > 0 && (
            <button onClick={onClear} style={{ background:"transparent", border:"none", color:"#f87171", fontSize:11, cursor:"pointer", fontFamily:"'Plus Jakarta Sans',sans-serif" }}>Clear all</button>
          )}
          <button onClick={onClose} style={{ background:"transparent", border:"none", color:muted, cursor:"pointer", fontSize:18 }}>
            <i className="ti ti-x" />
          </button>
        </div>
      </div>
      <div style={{ flex:1, overflow:"auto", padding:"8px" }}>
        {history.length === 0 ? (
          <div style={{ textAlign:"center", color:muted, fontSize:13, marginTop:40 }}>No history yet.<br/>Run an analysis to save it here.</div>
        ) : (
          history.slice().reverse().map((item, i) => (
            <div key={i} onClick={() => onRestore(item)}
              style={{ padding:"12px 14px", borderRadius:10, border:`1px solid ${border}`, marginBottom:8, cursor:"pointer", background: isDark ? "#0d0d1a" : "#f8fafc", transition:"all 0.15s" }}
              onMouseEnter={e => e.currentTarget.style.borderColor="#38bdf8"}
              onMouseLeave={e => e.currentTarget.style.borderColor=border}
            >
              <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:4 }}>
                <span style={{ fontSize:11, fontWeight:700, color: TABS.find(t=>t.id===item.tab)?.color || "#38bdf8", fontFamily:"'Plus Jakarta Sans',sans-serif" }}>
                  {TABS.find(t=>t.id===item.tab)?.label}
                </span>
                <span style={{ fontSize:10, color:muted, marginLeft:"auto" }}>{item.time}</span>
              </div>
              <div style={{ fontSize:11, color:muted }}>{item.lang} · {item.level}</div>
              <div style={{ fontSize:11, color: isDark ? "#334155" : "#94a3b8", marginTop:4, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
                {item.output.slice(0, 80)}…
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN COMPONENT
// ─────────────────────────────────────────────────────────────────────────────
export default function CodeSageAI() {
  // ── Core state ──
  const [tab, setTab]             = useState("explain");
  const [outs, setOuts]           = useState({});
  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState("");
  const [copied, setCopied]       = useState(false);
  const [sideCollapsed, setSideCollapsed] = useState(false);
  const [tabDropOpen, setTabDropOpen]     = useState(false);

  // ── File tabs (multiple files) ──
  const [files, setFiles] = useState([{ id:1, name:"untitled.py", code:EXAMPLE_CODE, lang:"Python" }]);
  const [activeFile, setActiveFile] = useState(1);
  const [nextFileId, setNextFileId] = useState(2);

  // ── Settings ──
  const [level, setLevel]   = useState("Intermediate");
  const [style, setStyle]   = useState("Teacher Style");
  const [theme, setTheme]   = useState("dark"); // "dark" | "light"

  // ── Extra inputs ──
  const [userInput, setUserInput] = useState("");
  const [repoCtx, setRepoCtx]     = useState("");

  // ── Chat ──
  const [chatOpen, setChatOpen]   = useState(false);
  const [chatHistory, setChatHistory] = useState([]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);

  // ── History ──
  const [historyOpen, setHistoryOpen] = useState(false);
  const [analysisHistory, setAnalysisHistory] = useState(() => {
    try { return JSON.parse(localStorage.getItem("codesage_history") || "[]"); } catch { return []; }
  });

  // ── Onboarding ──
  const [showOnboarding, setShowOnboarding] = useState(() => {
    return !localStorage.getItem("codesage_onboarded");
  });

  // ── Auto-fix state ──
  const [fixing, setFixing] = useState(false);

  const outRef     = useRef(null);
  const abortRef   = useRef(null);
  const fileRef    = useRef(null);
  const zipRef     = useRef(null);
  const tabDropRef = useRef(null);
  const chatEndRef = useRef(null);

  // Derived
  const curFile = files.find(f => f.id === activeFile) || files[0];
  const code    = curFile.code;
  const lang    = curFile.lang;
  const setCode = (val) => setFiles(fs => fs.map(f => f.id === activeFile ? { ...f, code: val } : f));
  const setLang = (val) => setFiles(fs => fs.map(f => f.id === activeFile ? { ...f, lang: val } : f));

  // ── Effects ──
  useEffect(() => {
    if (outRef.current) outRef.current.scrollTop = outRef.current.scrollHeight;
  }, [outs, tab]);

  useEffect(() => {
    if (chatEndRef.current) chatEndRef.current.scrollIntoView({ behavior:"smooth" });
  }, [chatHistory]);

  useEffect(() => {
    const handler = (e) => {
      if (tabDropRef.current && !tabDropRef.current.contains(e.target)) setTabDropOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  useEffect(() => {
    const s = document.createElement("script");
    s.src = "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js";
    document.head.appendChild(s);
    return () => { try { document.head.removeChild(s); } catch {} };
  }, []);

  useEffect(() => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@latest/tabler-icons.min.css";
    document.head.appendChild(link);
    const font = document.createElement("link");
    font.rel = "stylesheet";
    font.href = "https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap";
    document.head.appendChild(font);
    return () => { try { document.head.removeChild(link); document.head.removeChild(font); } catch {} };
  }, []);

  // Persist history
  useEffect(() => {
    localStorage.setItem("codesage_history", JSON.stringify(analysisHistory));
  }, [analysisHistory]);

  // ── File handlers ──
  const handleFile = (e) => {
    const f = e.target.files[0]; if (!f) return;
    const ext = f.name.split(".").pop().toLowerCase();
    const detectedLang = EXT_MAP[ext] || "JavaScript";
    const reader = new FileReader();
    reader.onload = ev => {
      const newId = nextFileId;
      setNextFileId(id => id + 1);
      setFiles(fs => [...fs, { id:newId, name:f.name, code:ev.target.result, lang:detectedLang }]);
      setActiveFile(newId);
    };
    reader.readAsText(f);
    e.target.value = "";
  };

  const handleZip = (e) => {
    const f = e.target.files[0]; if (!f) return;
    setTab("github");
    setCode(`// Project ZIP: ${f.name} (${(f.size/1024).toFixed(1)} KB)\n// Paste key files or folder structure below for analysis`);
    setLang("JavaScript");
    e.target.value = "";
  };

  const addNewFile = () => {
    const newId = nextFileId;
    setNextFileId(id => id + 1);
    setFiles(fs => [...fs, { id:newId, name:`file${newId}.py`, code:"", lang:"Python" }]);
    setActiveFile(newId);
  };

  const closeFile = (id) => {
    if (files.length === 1) return;
    const remaining = files.filter(f => f.id !== id);
    setFiles(remaining);
    if (activeFile === id) setActiveFile(remaining[remaining.length - 1].id);
  };

  // ── Core API call ──
  const callAPI = async (prompt, signal, onChunk) => {
    let lastErr = "No models responded.";
    for (const model of FREE_MODELS) {
      if (signal.aborted) throw new DOMException("Aborted","AbortError");
      try {
        const res = await fetch(OR_URL, {
          method:"POST", signal,
          headers: {
            "Content-Type":"application/json",
            "Authorization":`Bearer ${OR_KEY}`,
            "HTTP-Referer":"https://codesage.ai",
            "X-Title":"CodeSage AI",
          },
          body: JSON.stringify({
            model, max_tokens:4000, stream:false,
            messages:[
              { role:"system", content:"You are CodeSage AI, the world's most advanced code explanation system. Always produce rich, well-structured markdown with headers, tables, code blocks, bullet points, and emojis. Be thorough, accurate, and educational." },
              { role:"user", content:prompt },
            ],
          }),
        });
        const json = await res.json();
        if (json.error) { lastErr = json.error.message || "Model error"; continue; }
        const text = json.choices?.[0]?.message?.content;
        if (!text) { lastErr = "Empty response from model"; continue; }
        // Simulated streaming
        let displayed = "";
        const chars = text.split("");
        const CHUNK = 8;
        for (let i = 0; i < chars.length; i += CHUNK) {
          if (signal.aborted) return;
          displayed += chars.slice(i, i + CHUNK).join("");
          onChunk(displayed);
          await new Promise(r => setTimeout(r, 10));
        }
        return text;
      } catch (err) {
        if (err.name === "AbortError") throw err;
        lastErr = err.message;
      }
    }
    throw new Error(lastErr);
  };

  // ── Analyze ──
  const analyze = async () => {
    if (!code.trim() || loading) return;
    if (abortRef.current) abortRef.current.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true); setError("");
    setOuts(p => ({ ...p, [tab]:"" }));
    try {
      const finalText = await callAPI(
        buildPrompt(tab, code, lang, level, style, userInput),
        ctrl.signal,
        (chunk) => setOuts(p => ({ ...p, [tab]:chunk }))
      );
      if (finalText) {
        const entry = {
          tab, lang, level, style,
          output: finalText,
          code: code.slice(0, 200),
          time: new Date().toLocaleString(),
        };
        setAnalysisHistory(h => [...h.slice(-49), entry]);
      }
    } catch (e) {
      if (e.name !== "AbortError") setError(e.message);
    } finally { setLoading(false); }
  };

  const stop = () => { if (abortRef.current) abortRef.current.abort(); setLoading(false); };

  // ── Auto-fix ──
  const autoFix = async () => {
    const bugOut = outs["bugs"]; if (!bugOut || fixing) return;
    setFixing(true);
    const ctrl = new AbortController();
    try {
      let fixed = "";
      await callAPI(buildFixPrompt(code, lang, bugOut), ctrl.signal, (chunk) => { fixed = chunk; });
      // Extract code block if present
      const match = fixed.match(/```[\w]*\n([\s\S]*?)```/);
      if (match) setCode(match[1]);
      else setCode(fixed);
    } catch (e) { /* silent */ }
    finally { setFixing(false); }
  };

  // ── Chat ──
  const sendChat = async () => {
    const q = chatInput.trim(); if (!q || chatLoading) return;
    const newHistory = [...chatHistory, { role:"user", content:q }];
    setChatHistory(newHistory);
    setChatInput("");
    setChatLoading(true);
    const ctrl = new AbortController();
    try {
      let reply = "";
      await callAPI(buildChatPrompt(code, lang, newHistory, q), ctrl.signal, (chunk) => { reply = chunk; });
      setChatHistory(h => [...h, { role:"assistant", content:reply }]);
    } catch (e) {
      setChatHistory(h => [...h, { role:"assistant", content:"Sorry, I couldn't get a response. Please try again." }]);
    } finally { setChatLoading(false); }
  };

  // ── Copy ──
  const copy = async () => {
    const out = outs[tab] || ""; if (!out) return;
    await navigator.clipboard.writeText(out);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  };

  // ── Downloads ──
  // Shared: convert markdown to clean readable text
  const mdToText = (md) => {
    const date = new Date().toLocaleDateString("en-US", { year:"numeric", month:"long", day:"numeric" });
    const tabLabel = TABS.find(t=>t.id===tab)?.label || tab;
    const divider = "═".repeat(72);
    const thin    = "─".repeat(72);
    let out = md;
    // headings → uppercase sections
    out = out.replace(/^#### (.+)$/gm, (_, t) => `\n  ▸ ${t.toUpperCase()}\n`);
    out = out.replace(/^### (.+)$/gm,  (_, t) => `\n┌─ ${t} ${"─".repeat(Math.max(0,68-t.length))}┐\n`);
    out = out.replace(/^## (.+)$/gm,   (_, t) => `\n${thin}\n  ${t.toUpperCase()}\n${thin}\n`);
    out = out.replace(/^# (.+)$/gm,    (_, t) => `\n${divider}\n  ${t.toUpperCase()}\n${divider}\n`);
    // bold/italic/code
    out = out.replace(/\*\*([^*]+)\*\*/g, "[$1]");
    out = out.replace(/`([^`]+)`/g, "'$1'");
    out = out.replace(/\*([^*]+)\*/g, "_$1_");
    // lists
    out = out.replace(/^- (.+)$/gm, "  •  $1");
    out = out.replace(/^\* (.+)$/gm, "  •  $1");
    out = out.replace(/^(\d+)\. (.+)$/gm, "  $1.  $2");
    // blockquote
    out = out.replace(/^> (.+)$/gm, "  │  $1");
    // code blocks
    out = out.replace(/```[\w]*\n([\s\S]*?)```/g, (_, code) => {
      const lines = code.split("\n");
      const boxed = lines.map(l => `  │  ${l}`).join("\n");
      return `\n  ┌${"─".repeat(68)}┐\n${boxed}\n  └${"─".repeat(68)}┘\n`;
    });
    // tables → simple aligned text
    out = out.replace(/\|(.+)\|/g, (row) => {
      const cells = row.split("|").slice(1,-1).map(c => c.trim());
      return "  " + cells.join("   │   ");
    });
    const header = [
      divider,
      "  CODESAGE AI  —  ANALYSIS REPORT",
      divider,
      `  Analysis Type  :  ${tabLabel}`,
      `  Language       :  ${lang}`,
      `  Level          :  ${level}`,
      `  Style          :  ${style}`,
      `  Generated      :  ${date}`,
      divider,
      "",
    ].join("\n");
    const footer = [
      "",
      divider,
      "  Generated by CodeSage AI  |  Advanced Code Intelligence",
      "  https://codesage.ai",
      divider,
    ].join("\n");
    return header + out + footer;
  };

  const dlTXT = () => {
    const out = outs[tab] || ""; if (!out) return;
    const blob = new Blob([mdToText(out)], { type:"text/plain;charset=utf-8" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `CodeSage_${tab}_${lang}.txt`; a.click();
  };

  const dlPDF = () => {
    const out = outs[tab] || ""; if (!out) return;
    const tabLabel = TABS.find(t=>t.id===tab)?.label || tab;
    const tabColor = TABS.find(t=>t.id===tab)?.color || "#38bdf8";
    const date = new Date().toLocaleDateString("en-US", { year:"numeric", month:"long", day:"numeric" });
    // Convert hex color to RGB
    const hexToRgb = (hex) => {
      const r = parseInt(hex.slice(1,3),16), g = parseInt(hex.slice(3,5),16), b = parseInt(hex.slice(5,7),16);
      return [r,g,b];
    };
    const [cr,cg,cb] = hexToRgb(tabColor);

    if (window.jspdf) {
      const { jsPDF } = window.jspdf;
      const doc = new jsPDF({ orientation:"portrait", unit:"mm", format:"a4" });
      const W = 210, H = 297, M = 18, CW = W - M*2;

      // ── Cover page ──
      // Dark background
      doc.setFillColor(7,7,16); doc.rect(0,0,W,H,"F");
      // Accent bar top
      doc.setFillColor(cr,cg,cb); doc.rect(0,0,W,2,"F");
      // Gradient-like side accent
      doc.setFillColor(cr,cg,cb); doc.setGState(doc.GState({ opacity:0.15 }));
      doc.rect(0,0,6,H,"F");
      doc.setGState(doc.GState({ opacity:1 }));

      // Logo area
      doc.setFillColor(124,58,237); doc.roundedRect(M,20,14,14,3,3,"F");
      doc.setTextColor(255,255,255); doc.setFontSize(10); doc.setFont("helvetica","bold");
      doc.text("CS", M+3.5, 29);

      // Title
      doc.setTextColor(cr,cg,cb); doc.setFontSize(28); doc.setFont("helvetica","bold");
      doc.text("CodeSage AI", M+18, 30);
      doc.setTextColor(100,116,139); doc.setFontSize(9); doc.setFont("helvetica","normal");
      doc.text("ADVANCED CODE INTELLIGENCE", M+18, 37);

      // Divider
      doc.setDrawColor(cr,cg,cb); doc.setLineWidth(0.5); doc.line(M,42,W-M,42);

      // Report type badge
      doc.setFillColor(cr,cg,cb); doc.setGState(doc.GState({ opacity:0.12 }));
      doc.roundedRect(M,48,CW,22,4,4,"F");
      doc.setGState(doc.GState({ opacity:1 }));
      doc.setTextColor(cr,cg,cb); doc.setFontSize(16); doc.setFont("helvetica","bold");
      doc.text(tabLabel.toUpperCase(), M+8, 61);

      // Meta info grid
      const meta = [
        ["Language", lang], ["Level", level], ["Style", style], ["Generated", date],
      ];
      doc.setFontSize(9); doc.setFont("helvetica","normal");
      meta.forEach(([k,v], i) => {
        const x = M + (i%2) * (CW/2 + 4);
        const y = 82 + Math.floor(i/2) * 12;
        doc.setTextColor(100,116,139); doc.text(k.toUpperCase(), x, y);
        doc.setTextColor(226,232,240); doc.setFont("helvetica","bold");
        doc.text(v, x, y+5);
        doc.setFont("helvetica","normal");
      });

      // Thin divider
      doc.setDrawColor(30,30,60); doc.setLineWidth(0.3); doc.line(M,108,W-M,108);

      // ── Content pages ──
      // Parse markdown into structured segments
      const lines = out.split("\n");
      let y = 118;
      const addPage = () => {
        doc.addPage();
        doc.setFillColor(7,7,16); doc.rect(0,0,W,H,"F");
        doc.setFillColor(cr,cg,cb); doc.rect(0,0,W,1,"F");
        doc.setFillColor(cr,cg,cb); doc.setGState(doc.GState({ opacity:0.1 }));
        doc.rect(0,0,5,H,"F");
        doc.setGState(doc.GState({ opacity:1 }));
        // Page header
        doc.setTextColor(100,116,139); doc.setFontSize(8); doc.setFont("helvetica","normal");
        doc.text("CodeSage AI  ·  " + tabLabel, M, 10);
        doc.setDrawColor(30,30,60); doc.line(M,12,W-M,12);
        y = 20;
      };
      const checkY = (needed=8) => { if (y + needed > H-16) addPage(); };

      let inCode = false, codeLines = [], codeLang = "";
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];

        // Code block start/end
        if (line.startsWith("```")) {
          if (!inCode) {
            inCode = true; codeLines = []; codeLang = line.slice(3).trim();
          } else {
            // Render code block
            inCode = false;
            const blockH = codeLines.length * 4.5 + 10;
            checkY(blockH + 4);
            // Code block background
            doc.setFillColor(9,9,18); doc.roundedRect(M,y,CW,blockH,3,3,"F");
            doc.setDrawColor(30,30,60); doc.setLineWidth(0.3); doc.roundedRect(M,y,CW,blockH,3,3,"S");
            // Lang label
            if (codeLang) {
              doc.setFillColor(cr,cg,cb); doc.setGState(doc.GState({ opacity:0.15 }));
              doc.roundedRect(M+2,y+2,codeLang.length*2.2+6,5,1,1,"F");
              doc.setGState(doc.GState({ opacity:1 }));
              doc.setTextColor(cr,cg,cb); doc.setFontSize(6); doc.setFont("helvetica","bold");
              doc.text(codeLang.toUpperCase(), M+5, y+5.5);
            }
            // Code lines
            doc.setTextColor(200,210,220); doc.setFontSize(7.5); doc.setFont("courier","normal");
            let cy = y + (codeLang ? 10 : 6);
            codeLines.forEach(cl => {
              const wrapped = doc.splitTextToSize(cl || " ", CW-10);
              wrapped.forEach(wl => { doc.text(wl, M+5, cy); cy += 4; });
            });
            y += blockH + 4;
          }
          continue;
        }
        if (inCode) { codeLines.push(line); continue; }

        // Table rows
        if (line.startsWith("|")) {
          if (/^\|[\s\-:|]+\|$/.test(line.replace(/\s/g,""))) continue;
          const cells = line.split("|").slice(1,-1).map(c => c.trim());
          checkY(7);
          const colW = CW / cells.length;
          cells.forEach((cell, ci) => {
            doc.setFillColor(ci===0 ? 26 : 13, ci===0 ? 26 : 13, ci===0 ? 46 : 26);
            doc.rect(M + ci*colW, y-4, colW, 7, "F");
            doc.setTextColor(200,210,220); doc.setFontSize(7.5); doc.setFont("helvetica","normal");
            const wrapped = doc.splitTextToSize(cell, colW-4);
            doc.text(wrapped[0] || "", M + ci*colW + 2, y);
          });
          doc.setDrawColor(30,30,60); doc.setLineWidth(0.2); doc.rect(M,y-4,CW,7,"S");
          y += 7; continue;
        }

        // Headings
        if (line.startsWith("# ")) {
          checkY(16);
          doc.setFillColor(cr,cg,cb); doc.setGState(doc.GState({ opacity:0.1 }));
          doc.rect(M,y-5,CW,12,"F");
          doc.setGState(doc.GState({ opacity:1 }));
          doc.setFillColor(cr,cg,cb); doc.rect(M,y-5,3,12,"F");
          doc.setTextColor(cr,cg,cb); doc.setFontSize(13); doc.setFont("helvetica","bold");
          doc.text(line.slice(2).replace(/\*\*/g,""), M+6, y+3);
          y += 14; continue;
        }
        if (line.startsWith("## ")) {
          checkY(12);
          doc.setDrawColor(cr,cg,cb); doc.setLineWidth(0.4); doc.line(M,y+2,M+40,y+2);
          doc.setTextColor(cr,cg,cb); doc.setFontSize(11); doc.setFont("helvetica","bold");
          doc.text(line.slice(3).replace(/\*\*/g,""), M, y);
          y += 10; continue;
        }
        if (line.startsWith("### ")) {
          checkY(9);
          doc.setTextColor(100,220,150); doc.setFontSize(9.5); doc.setFont("helvetica","bold");
          doc.text("▸  " + line.slice(4).replace(/\*\*/g,""), M, y);
          y += 8; continue;
        }
        if (line.startsWith("#### ")) {
          checkY(8);
          doc.setTextColor(251,191,36); doc.setFontSize(9); doc.setFont("helvetica","bold");
          doc.text(line.slice(5).replace(/\*\*/g,""), M+4, y);
          y += 7; continue;
        }

        // Bullet
        if (line.startsWith("- ") || line.startsWith("* ")) {
          const txt = line.slice(2).replace(/\*\*([^*]+)\*\*/g,"$1").replace(/`([^`]+)`/g,"'$1'");
          const wrapped = doc.splitTextToSize(txt, CW-10);
          checkY(wrapped.length * 4.5 + 2);
          doc.setFillColor(cr,cg,cb); doc.circle(M+2, y-1, 0.8, "F");
          doc.setTextColor(220,228,240); doc.setFontSize(8.5); doc.setFont("helvetica","normal");
          wrapped.forEach((wl,wi) => { doc.text(wl, M+6, y + wi*4.5); });
          y += wrapped.length * 4.5 + 1; continue;
        }

        // Numbered list
        const numMatch = line.match(/^(\d+)\. (.*)/);
        if (numMatch) {
          const txt = numMatch[2].replace(/\*\*([^*]+)\*\*/g,"$1").replace(/`([^`]+)`/g,"'$1'");
          const wrapped = doc.splitTextToSize(txt, CW-12);
          checkY(wrapped.length * 4.5 + 2);
          doc.setTextColor(251,191,36); doc.setFontSize(8.5); doc.setFont("helvetica","bold");
          doc.text(numMatch[1]+".", M+1, y);
          doc.setTextColor(220,228,240); doc.setFont("helvetica","normal");
          wrapped.forEach((wl,wi) => { doc.text(wl, M+8, y + wi*4.5); });
          y += wrapped.length * 4.5 + 1; continue;
        }

        // Blockquote
        if (line.startsWith("> ")) {
          const txt = line.slice(2).replace(/\*\*([^*]+)\*\*/g,"$1");
          const wrapped = doc.splitTextToSize(txt, CW-12);
          checkY(wrapped.length * 4.5 + 4);
          doc.setFillColor(cr,cg,cb); doc.setGState(doc.GState({ opacity:0.08 }));
          doc.rect(M,y-4,CW,wrapped.length*4.5+4,"F");
          doc.setGState(doc.GState({ opacity:1 }));
          doc.setFillColor(cr,cg,cb); doc.rect(M,y-4,2,wrapped.length*4.5+4,"F");
          doc.setTextColor(148,163,184); doc.setFontSize(8.5); doc.setFont("helvetica","italic");
          wrapped.forEach((wl,wi) => { doc.text(wl, M+6, y + wi*4.5); });
          y += wrapped.length * 4.5 + 4; continue;
        }

        // Horizontal rule
        if (/^[-=]{3,}$/.test(line.trim())) {
          checkY(6);
          doc.setDrawColor(30,30,60); doc.setLineWidth(0.3); doc.line(M,y,W-M,y);
          y += 6; continue;
        }

        // Empty line
        if (line.trim() === "") { y += 3; continue; }

        // Normal paragraph
        const clean = line.replace(/\*\*([^*]+)\*\*/g,"$1").replace(/`([^`]+)`/g,"'$1'").replace(/\*([^*]+)\*/g,"$1");
        const wrapped = doc.splitTextToSize(clean, CW);
        checkY(wrapped.length * 4.5 + 1);
        doc.setTextColor(200,210,220); doc.setFontSize(8.5); doc.setFont("helvetica","normal");
        wrapped.forEach((wl,wi) => { doc.text(wl, M, y + wi*4.5); });
        y += wrapped.length * 4.5 + 1;
      }

      // ── Footer on every page ──
      const totalPages = doc.getNumberOfPages();
      for (let p = 1; p <= totalPages; p++) {
        doc.setPage(p);
        doc.setFillColor(7,7,16); doc.rect(0,H-10,W,10,"F");
        doc.setDrawColor(30,30,60); doc.line(M,H-10,W-M,H-10);
        doc.setTextColor(71,85,105); doc.setFontSize(7); doc.setFont("helvetica","normal");
        doc.text("CodeSage AI  ·  Advanced Code Intelligence", M, H-4);
        doc.text(`Page ${p} of ${totalPages}`, W-M, H-4, { align:"right" });
      }

      doc.save(`CodeSage_${tabLabel}_${lang}_Report.pdf`);
    } else {
      // Fallback: open print dialog
      const w = window.open("","_blank");
      if (w) { w.document.write(`<pre style="font-family:monospace;padding:20px;white-space:pre-wrap">${out}</pre>`); w.print(); }
    }
  };

  const dlDOCX = () => {
    const out = outs[tab] || ""; if (!out) return;
    const tabLabel = TABS.find(t=>t.id===tab)?.label || tab;
    const tabColor = TABS.find(t=>t.id===tab)?.color || "#38bdf8";
    const date = new Date().toLocaleDateString("en-US", { year:"numeric", month:"long", day:"numeric" });

    // Convert markdown to rich HTML for Word
    let body = out
      .replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");

    // Code blocks first (before other replacements)
    body = body.replace(/```([\w]*)\n([\s\S]*?)```/g, (_, lang, code) => {
      const langLabel = lang ? `<div style="font-size:8pt;color:#64748b;margin-bottom:4px;font-family:Arial;letter-spacing:1px">${lang.toUpperCase()}</div>` : "";
      return `<div style="background:#0f172a;border:1px solid #1e293b;border-left:3px solid ${tabColor};border-radius:6px;padding:14px 16px;margin:12px 0;page-break-inside:avoid">${langLabel}<pre style="font-family:'Courier New',monospace;font-size:9pt;color:#e2e8f0;margin:0;white-space:pre-wrap;line-height:1.6">${code.trim()}</pre></div>`;
    });

    // Headings
    body = body.replace(/^#### (.+)$/gm, `<h4 style="color:#d97706;font-size:11pt;font-family:Arial;margin:10px 0 4px;font-weight:700">$1</h4>`);
    body = body.replace(/^### (.+)$/gm,  `<h3 style="color:#16a34a;font-size:12pt;font-family:Arial;margin:14px 0 6px;font-weight:700;border-left:3px solid #16a34a;padding-left:8px">$1</h3>`);
    body = body.replace(/^## (.+)$/gm,   `<h2 style="color:${tabColor};font-size:14pt;font-family:Arial;margin:18px 0 8px;font-weight:700;border-bottom:2px solid ${tabColor};padding-bottom:4px">$1</h2>`);
    body = body.replace(/^# (.+)$/gm,    `<h1 style="color:#7c3aed;font-size:17pt;font-family:Arial;margin:22px 0 10px;font-weight:800;border-bottom:3px solid #7c3aed;padding-bottom:6px">$1</h1>`);

    // Inline formatting
    body = body.replace(/\*\*([^*\n]+)\*\*/g, "<strong style='color:#f1f5f9'>$1</strong>");
    body = body.replace(/`([^`\n]+)`/g, "<code style='font-family:Courier New;background:#1e293b;color:#38bdf8;padding:1px 5px;border-radius:3px;font-size:9pt'>$1</code>");
    body = body.replace(/\*([^*\n]+)\*/g, "<em style='color:#94a3b8'>$1</em>");

    // Lists
    body = body.replace(/^- (.+)$/gm, `<li style="color:#e2e8f0;margin:3px 0;line-height:1.6;font-family:Arial;font-size:10pt">$1</li>`);
    body = body.replace(/^(\d+)\. (.+)$/gm, `<li style="color:#e2e8f0;margin:3px 0;line-height:1.6;font-family:Arial;font-size:10pt"><strong style="color:#fbbf24">$1.</strong> $2</li>`);
    body = body.replace(/(<li[^>]*>[\s\S]*?<\/li>)/g, "<ul style='padding-left:20px;margin:6px 0'>$1</ul>");

    // Blockquote
    body = body.replace(/^&gt; (.+)$/gm, `<blockquote style="border-left:3px solid ${tabColor};margin:8px 0;padding:6px 12px;background:#0f172a;color:#94a3b8;font-style:italic;font-family:Arial;font-size:10pt">$1</blockquote>`);

    // HR
    body = body.replace(/^[-=]{3,}$/gm, `<hr style="border:none;border-top:1px solid #1e293b;margin:14px 0">`);

    // Paragraphs
    body = body.replace(/\n\n/g, "</p><p style='color:#e2e8f0;font-family:Arial;font-size:10pt;line-height:1.7;margin:6px 0'>");
    body = body.replace(/\n/g, "<br>");

    const html = `
<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head>
<meta charset="utf-8">
<title>CodeSage AI — ${tabLabel}</title>
<style>
  body { font-family:Arial,sans-serif; font-size:10pt; color:#e2e8f0; background:#070710; margin:0; padding:0; }
  @page { margin:20mm 18mm; }
</style>
</head>
<body style="background:#070710;color:#e2e8f0;font-family:Arial,sans-serif">

  <!-- Cover Header -->
  <div style="background:linear-gradient(135deg,#0a0a18,#0d0d2a);border-bottom:3px solid ${tabColor};padding:28px 24px 20px;margin-bottom:0">
    <table width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td>
          <div style="font-size:22pt;font-weight:800;color:${tabColor};font-family:Arial;letter-spacing:-0.5px">CodeSage AI</div>
          <div style="font-size:8pt;color:#475569;letter-spacing:2px;text-transform:uppercase;margin-top:2px;font-family:Arial">Advanced Code Intelligence</div>
        </td>
        <td align="right" valign="top">
          <div style="font-size:8pt;color:#475569;font-family:Arial">${date}</div>
        </td>
      </tr>
    </table>
  </div>

  <!-- Report type banner -->
  <div style="background:${tabColor}18;border-left:4px solid ${tabColor};padding:14px 24px;margin-bottom:0">
    <div style="font-size:15pt;font-weight:700;color:${tabColor};font-family:Arial">${tabLabel} Report</div>
    <div style="font-size:9pt;color:#64748b;margin-top:4px;font-family:Arial">
      Language: <strong style="color:#e2e8f0">${lang}</strong> &nbsp;·&nbsp;
      Level: <strong style="color:#e2e8f0">${level}</strong> &nbsp;·&nbsp;
      Style: <strong style="color:#e2e8f0">${style}</strong>
    </div>
  </div>

  <!-- Meta grid -->
  <table width="100%" cellpadding="8" cellspacing="0" style="background:#0a0a18;border-bottom:1px solid #1e1e3a;margin-bottom:20px">
    <tr>
      <td style="border-right:1px solid #1e1e3a;width:25%">
        <div style="font-size:7pt;color:#475569;text-transform:uppercase;letter-spacing:1px;font-family:Arial">Language</div>
        <div style="font-size:10pt;color:#e2e8f0;font-weight:700;font-family:Arial;margin-top:2px">${lang}</div>
      </td>
      <td style="border-right:1px solid #1e1e3a;width:25%">
        <div style="font-size:7pt;color:#475569;text-transform:uppercase;letter-spacing:1px;font-family:Arial">Level</div>
        <div style="font-size:10pt;color:#e2e8f0;font-weight:700;font-family:Arial;margin-top:2px">${level}</div>
      </td>
      <td style="border-right:1px solid #1e1e3a;width:25%">
        <div style="font-size:7pt;color:#475569;text-transform:uppercase;letter-spacing:1px;font-family:Arial">Style</div>
        <div style="font-size:10pt;color:#e2e8f0;font-weight:700;font-family:Arial;margin-top:2px">${style}</div>
      </td>
      <td style="width:25%">
        <div style="font-size:7pt;color:#475569;text-transform:uppercase;letter-spacing:1px;font-family:Arial">Generated</div>
        <div style="font-size:10pt;color:#e2e8f0;font-weight:700;font-family:Arial;margin-top:2px">${date}</div>
      </td>
    </tr>
  </table>

  <!-- Content -->
  <div style="padding:0 4px">
    <p style="color:#e2e8f0;font-family:Arial;font-size:10pt;line-height:1.7;margin:6px 0">${body}</p>
  </div>

  <!-- Footer -->
  <div style="margin-top:40px;border-top:1px solid #1e1e3a;padding:14px 0;text-align:center">
    <div style="font-size:8pt;color:#334155;font-family:Arial">Generated by <strong style="color:${tabColor}">CodeSage AI</strong> &nbsp;·&nbsp; Advanced Code Intelligence &nbsp;·&nbsp; codesage.ai</div>
  </div>

</body>
</html>`;

    const blob = new Blob([html], { type:"application/msword" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `CodeSage_${tabLabel}_${lang}_Report.doc`; a.click();
  };

  // ── Derived ──
  const curOut  = outs[tab] || "";
  const curTab  = TABS.find(t => t.id === tab);
  const isDark  = theme !== "light";
  const BG      = isDark ? "#070710" : "#f1f5f9";
  const PANEL   = isDark ? "#0a0a18" : "#ffffff";
  const BORDER  = isDark ? "#1e1e3a" : "#e2e8f0";
  const TEXT    = isDark ? "#e2e8f0" : "#1e293b";
  const MUTED   = isDark ? "#475569" : "#94a3b8";

  const S = {
    sel: { background: isDark ? "#0d0d1a" : "#f8fafc", border:`1px solid ${BORDER}`, color:TEXT, borderRadius:8, padding:"7px 10px", fontSize:13, outline:"none", cursor:"pointer", width:"100%", appearance:"none" },
    btn: (solid, color="#38bdf8", disabled=false) => ({
      background: solid ? color : "transparent",
      color: solid ? (isDark ? "#070710" : "#ffffff") : color,
      border:`1px solid ${color}`,
      borderRadius:8, padding:"8px 14px", fontSize:12, fontWeight:600,
      cursor: disabled ? "not-allowed" : "pointer",
      display:"flex", alignItems:"center", gap:6,
      opacity: disabled ? 0.4 : 1, transition:"all 0.15s", whiteSpace:"nowrap",
    }),
  };

  return (
    <div style={{ fontFamily:"'Plus Jakarta Sans','Segoe UI',system-ui,sans-serif", background:BG, height:"100vh", width:"100vw", color:TEXT, display:"flex", flexDirection:"column", overflow:"hidden", position:"fixed", top:0, left:0 }}>

      {/* ONBOARDING */}
      {showOnboarding && <OnboardingTooltip onDone={() => { setShowOnboarding(false); localStorage.setItem("codesage_onboarded","1"); }} />}

      {/* HISTORY PANEL */}
      {historyOpen && (
        <HistoryPanel
          history={analysisHistory}
          theme={theme}
          onRestore={(item) => { setTab(item.tab); setOuts(p => ({ ...p, [item.tab]:item.output })); setHistoryOpen(false); }}
          onClear={() => { setAnalysisHistory([]); localStorage.removeItem("codesage_history"); }}
          onClose={() => setHistoryOpen(false)}
        />
      )}

      {/* HEADER */}
      <header style={{ background:PANEL, borderBottom:`1px solid ${BORDER}`, padding:"10px 18px", display:"flex", alignItems:"center", justifyContent:"space-between", flexShrink:0, zIndex:10 }}>
        <div style={{ display:"flex", alignItems:"center", gap:12 }}>
          <div style={{ width:38, height:38, borderRadius:10, background:"linear-gradient(135deg,#7c3aed,#0ea5e9)", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
            <i className="ti ti-brain" style={{ fontSize:21, color:"white" }} />
          </div>
          <div>
            <div style={{ fontSize:19, fontWeight:800, letterSpacing:"-0.5px", background:"linear-gradient(90deg,#c084fc,#38bdf8)", WebkitBackgroundClip:"text", WebkitTextFillColor:"transparent", fontFamily:"'Plus Jakarta Sans',sans-serif" }}>
              CodeSage AI
            </div>
            <div style={{ fontSize:10, color:MUTED, letterSpacing:"1.8px", textTransform:"uppercase", fontFamily:"'Plus Jakarta Sans',sans-serif", fontWeight:500 }}>Advanced Code Explanation System</div>
          </div>
        </div>
        <div style={{ display:"flex", gap:8, alignItems:"center" }}>
          <div style={{ display:"flex", gap:4, alignItems:"center", background: isDark ? "#0d0d1a" : "#f8fafc", borderRadius:8, padding:"5px 10px", border:`1px solid ${BORDER}`, fontSize:11, color:MUTED }}>
            <i className="ti ti-language" style={{ color:"#38bdf8", fontSize:14 }} />
            {LANGUAGES.length} Languages
          </div>
          <div style={{ display:"flex", gap:4, alignItems:"center", background: isDark ? "#0d0d1a" : "#f8fafc", borderRadius:8, padding:"5px 10px", border:`1px solid ${BORDER}`, fontSize:11, color:MUTED }}>
            <i className="ti ti-sparkles" style={{ color:"#c084fc", fontSize:14 }} />
            {TABS.length} Modes
          </div>
          <input ref={fileRef} type="file" style={{ display:"none" }} onChange={handleFile}
            accept=".py,.js,.ts,.java,.c,.cpp,.cs,.go,.rs,.php,.swift,.kt,.sql,.sh,.bash,.asm,.s,.html,.css,.r,.m,.dart,.scala,.lua,.pl,.hs,.txt" />
          <input ref={zipRef} type="file" style={{ display:"none" }} onChange={handleZip} accept=".zip,.tar,.gz" />
          <button onClick={() => fileRef.current?.click()} style={S.btn(false,"#64748b")}>
            <i className="ti ti-upload" /> Upload File
          </button>
          <button onClick={() => zipRef.current?.click()} style={S.btn(false,"#94a3b8")}>
            <i className="ti ti-file-zip" /> Upload ZIP
          </button>
          {/* History */}
          <button onClick={() => setHistoryOpen(o => !o)} style={S.btn(false,"#fbbf24")}>
            <i className="ti ti-history" />
            {analysisHistory.length > 0 && <span style={{ fontSize:10, background:"#fbbf24", color:"#070710", borderRadius:10, padding:"1px 5px", fontWeight:700 }}>{analysisHistory.length}</span>}
          </button>
          {/* Theme toggle */}
          <button onClick={() => setTheme(t => t === "dark" ? "light" : "dark")} style={S.btn(false, isDark ? "#64748b" : "#0369a1")} title="Toggle theme">
            <i className={`ti ti-${isDark ? "sun" : "moon"}`} />
          </button>
          {/* GitHub */}
          <a href="https://github.com/Rizzviii/CodeSage-AI" target="_blank" rel="noopener noreferrer"
            style={{ ...S.btn(false,"#64748b"), textDecoration:"none" }} title="View on GitHub">
            <i className="ti ti-brand-github" style={{ fontSize:16 }} />
          </a>
        </div>
      </header>

      {/* BODY */}
      <div style={{ display:"flex", flex:1, overflow:"hidden", minHeight:0, position:"relative" }}>

        {/* COLLAPSE TOGGLE */}
        <button
          onClick={() => setSideCollapsed(c => !c)}
          style={{ position:"absolute", left: sideCollapsed ? 14 : 368, top:"50%", transform:"translateY(-50%)", background:"linear-gradient(135deg,#1a1a2e,#0d0d1a)", border:"1px solid #38bdf8", borderRadius:"50%", width:28, height:28, display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer", zIndex:100, color:"#38bdf8", boxShadow:"0 0 12px rgba(56,189,248,0.3)", transition:"left 0.25s", flexShrink:0 }}
          title={sideCollapsed ? "Expand panel" : "Collapse panel"}
        >
          <i className={`ti ti-chevron-${sideCollapsed ? "right" : "left"}`} style={{ fontSize:13 }} />
        </button>

        {/* LEFT PANEL */}
        <div style={{ width:sideCollapsed?0:380, minWidth:0, background:PANEL, borderRight: sideCollapsed?"none":`1px solid ${BORDER}`, display:"flex", flexDirection:"column", transition:"width 0.25s", overflow:"hidden", flexShrink:0 }}>
          {!sideCollapsed && (
            <>
              {/* File tabs */}
              <div style={{ display:"flex", alignItems:"center", borderBottom:`1px solid ${BORDER}`, background: isDark ? "#0d0d1a" : "#f8fafc", overflowX:"auto", flexShrink:0, scrollbarWidth:"none" }}>
                {files.map(f => (
                  <div key={f.id} onClick={() => setActiveFile(f.id)}
                    style={{ display:"flex", alignItems:"center", gap:6, padding:"7px 12px", cursor:"pointer", borderBottom: f.id===activeFile ? "2px solid #38bdf8" : "2px solid transparent", color: f.id===activeFile ? "#38bdf8" : MUTED, fontSize:11, fontWeight: f.id===activeFile ? 600 : 400, whiteSpace:"nowrap", flexShrink:0 }}>
                    <i className="ti ti-file-code" style={{ fontSize:12 }} />
                    {f.name}
                    {files.length > 1 && (
                      <span onClick={e => { e.stopPropagation(); closeFile(f.id); }}
                        style={{ fontSize:10, color:MUTED, marginLeft:2, padding:"0 2px", borderRadius:3, cursor:"pointer" }}>✕</span>
                    )}
                  </div>
                ))}
                <button onClick={addNewFile} style={{ padding:"7px 10px", background:"transparent", border:"none", color:MUTED, cursor:"pointer", fontSize:14, flexShrink:0 }} title="New file">
                  <i className="ti ti-plus" />
                </button>
              </div>

              {/* Settings */}
              <div style={{ padding:"12px 14px", borderBottom:`1px solid ${BORDER}`, flexShrink:0 }}>
                <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8, marginBottom:8 }}>
                  <div>
                    <div style={{ fontSize:10, color:MUTED, marginBottom:5, textTransform:"uppercase", letterSpacing:"0.8px", fontFamily:"'Plus Jakarta Sans',sans-serif", fontWeight:600 }}>Language</div>
                    <div style={{ position:"relative" }}>
                      <select value={lang} onChange={e => setLang(e.target.value)} style={S.sel}>
                        {LANGUAGES.map(l => <option key={l}>{l}</option>)}
                      </select>
                      <i className="ti ti-chevron-down" style={{ position:"absolute", right:8, top:"50%", transform:"translateY(-50%)", fontSize:12, color:MUTED, pointerEvents:"none" }} />
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize:10, color:MUTED, marginBottom:5, textTransform:"uppercase", letterSpacing:"0.8px", fontFamily:"'Plus Jakarta Sans',sans-serif", fontWeight:600 }}>Level</div>
                    <div style={{ position:"relative" }}>
                      <select value={level} onChange={e => setLevel(e.target.value)} style={S.sel}>
                        {LEVELS.map(l => <option key={l}>{l}</option>)}
                      </select>
                      <i className="ti ti-chevron-down" style={{ position:"absolute", right:8, top:"50%", transform:"translateY(-50%)", fontSize:12, color:MUTED, pointerEvents:"none" }} />
                    </div>
                  </div>
                </div>
                <div>
                  <div style={{ fontSize:10, color:MUTED, marginBottom:5, textTransform:"uppercase", letterSpacing:"0.8px", fontFamily:"'Plus Jakarta Sans',sans-serif", fontWeight:600 }}>Explanation Style</div>
                  <div style={{ position:"relative" }}>
                    <select value={style} onChange={e => setStyle(e.target.value)} style={S.sel}>
                      {STYLES.map(s => <option key={s}>{s}</option>)}
                    </select>
                    <i className="ti ti-chevron-down" style={{ position:"absolute", right:8, top:"50%", transform:"translateY(-50%)", fontSize:12, color:MUTED, pointerEvents:"none" }} />
                  </div>
                </div>
              </div>

              {/* CodeMirror editor */}
              <div style={{ flex:1, overflow:"hidden", minHeight:0, display:"flex", flexDirection:"column" }}>
                <div style={{ background: isDark ? "#0d0d1a" : "#f8fafc", borderBottom:`1px solid ${BORDER}`, padding:"6px 14px", display:"flex", justifyContent:"space-between", alignItems:"center", flexShrink:0 }}>
                  <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                    <span style={{ fontSize:11, color:"#38bdf8", fontFamily:"monospace" }}>{lang}</span>
                    <span style={{ width:1, height:12, background:BORDER }} />
                    <span style={{ fontSize:11, color:MUTED }}>{code.split("\n").length} lines</span>
                  </div>
                  <button onClick={() => setCode("")} style={{ fontSize:11, color:MUTED, background:"transparent", border:"none", cursor:"pointer", padding:"2px 6px", borderRadius:4 }}>
                    <i className="ti ti-trash" /> Clear
                  </button>
                </div>
                <div style={{ flex:1, overflow:"auto" }}>
                  <CodeMirror
                    value={code}
                    onChange={setCode}
                    theme={isDark ? oneDark : undefined}
                    extensions={[getLangExtension(lang)]}
                    basicSetup={{ lineNumbers:true, foldGutter:true, highlightActiveLine:true, autocompletion:true }}
                    style={{ fontSize:12.5, height:"100%", fontFamily:"'Fira Code','Courier New',monospace" }}
                  />
                </div>
              </div>

              {tab === "iosim" && (
                <div style={{ padding:"10px 14px", borderTop:`1px solid ${BORDER}`, flexShrink:0 }}>
                  <div style={{ fontSize:10, color:"#2dd4bf", marginBottom:6, textTransform:"uppercase", letterSpacing:"0.8px", display:"flex", alignItems:"center", gap:6 }}>
                    <i className="ti ti-terminal-2" style={{ fontSize:13 }} /> Test Input
                  </div>
                  <textarea value={userInput} onChange={e => setUserInput(e.target.value)}
                    placeholder="Enter sample input values to simulate..." rows={3}
                    style={{ ...S.sel, resize:"vertical", fontFamily:"'Fira Code',monospace", fontSize:12, lineHeight:1.5, boxSizing:"border-box" }} />
                </div>
              )}

              {(tab === "github" || tab === "api") && (
                <div style={{ padding:"10px 14px", borderTop:`1px solid ${BORDER}`, flexShrink:0 }}>
                  <div style={{ fontSize:10, color:"#94a3b8", marginBottom:6, textTransform:"uppercase", letterSpacing:"0.8px" }}>
                    {tab === "github" ? "Repo Context (optional)" : "API Context (optional)"}
                  </div>
                  <textarea value={repoCtx} onChange={e => setRepoCtx(e.target.value)}
                    placeholder={tab === "github" ? "Paste folder structure, README, or key files..." : "Paste API routes, middleware, or request/response examples..."}
                    rows={3}
                    style={{ ...S.sel, resize:"vertical", fontFamily:"'Fira Code',monospace", fontSize:12, lineHeight:1.5, boxSizing:"border-box" }} />
                </div>
              )}

              <div style={{ padding:"12px 14px", borderTop:`1px solid ${BORDER}`, display:"flex", gap:8, flexShrink:0 }}>
                <button onClick={analyze} disabled={loading || !code.trim()}
                  style={{ flex:1, background: loading||!code.trim() ? (isDark?"#151525":"#e2e8f0") : "linear-gradient(135deg,#7c3aed,#0ea5e9)", color: loading||!code.trim() ? MUTED : "white", border:"none", borderRadius:10, padding:"10px 0", fontSize:13, fontWeight:700, cursor: loading||!code.trim() ? "not-allowed" : "pointer", display:"flex", alignItems:"center", justifyContent:"center", gap:8, opacity: !code.trim() ? 0.5 : 1 }}>
                  {loading
                    ? <><i className="ti ti-loader-2" style={{ animation:"spin 1s linear infinite", fontSize:16 }} /> Analyzing...</>
                    : <><i className="ti ti-sparkles" style={{ fontSize:16 }} /> Analyze Code</>}
                </button>
                {loading && (
                  <button onClick={stop} style={S.btn(false,"#f87171")} title="Stop">
                    <i className="ti ti-player-stop" />
                  </button>
                )}
              </div>
            </>
          )}
        </div>

        {/* RIGHT PANEL */}
        <div style={{ flex:1, display:"flex", flexDirection:"column", overflow:"hidden", minWidth:0 }}>

          {/* Tab dropdown */}
          <div ref={tabDropRef} style={{ background:PANEL, borderBottom:`1px solid ${BORDER}`, padding:"10px 16px", display:"flex", alignItems:"center", gap:10, flexShrink:0, position:"relative", zIndex:50 }}>
            <button onClick={() => setTabDropOpen(o => !o)}
              style={{ display:"flex", alignItems:"center", gap:10, background: isDark ? "#0d0d1a" : "#f8fafc", border:`1px solid ${curTab?.color}50`, borderRadius:10, padding:"8px 14px", cursor:"pointer", color:curTab?.color, fontFamily:"'Plus Jakarta Sans',sans-serif", fontWeight:600, fontSize:13, flex:1, maxWidth:280, transition:"all 0.15s" }}>
              <i className={`ti ${curTab?.icon}`} style={{ fontSize:16 }} />
              <span style={{ flex:1, textAlign:"left" }}>{curTab?.label}</span>
              {outs[tab] && <span style={{ width:6, height:6, borderRadius:"50%", background:curTab?.color, flexShrink:0 }} />}
              <i className={`ti ti-chevron-${tabDropOpen ? "up" : "down"}`} style={{ fontSize:13, color:MUTED, flexShrink:0 }} />
            </button>
            <span style={{ fontSize:11, color:MUTED, background: isDark ? "#0d0d1a" : "#f8fafc", border:`1px solid ${BORDER}`, borderRadius:6, padding:"4px 10px", whiteSpace:"nowrap" }}>
              {TABS.length} Modes
            </span>
            {/* Chat button */}
            <button onClick={() => setChatOpen(o => !o)} style={{ ...S.btn(chatOpen, "#22d3ee"), padding:"8px 12px" }} title="Chat with your code">
              <i className="ti ti-message-circle" style={{ fontSize:15 }} />
              {chatHistory.length > 0 && <span style={{ fontSize:10, background:"#22d3ee", color:"#070710", borderRadius:10, padding:"1px 5px", fontWeight:700 }}>{chatHistory.length}</span>}
            </button>

            {tabDropOpen && (
              <div style={{ position:"absolute", top:"calc(100% + 4px)", left:16, width:320, background: isDark ? "#0d0d1a" : "#ffffff", border:`1px solid ${BORDER}`, borderRadius:12, overflow:"hidden", boxShadow:"0 16px 48px rgba(0,0,0,0.6)", zIndex:100 }}>
                <div style={{ padding:"8px", display:"grid", gridTemplateColumns:"1fr 1fr", gap:4 }}>
                  {TABS.map(t => (
                    <button key={t.id} onClick={() => { setTab(t.id); setTabDropOpen(false); }}
                      style={{ display:"flex", alignItems:"center", gap:8, padding:"9px 12px", borderRadius:8, border:"none", background: tab===t.id ? `${t.color}18` : "transparent", color: tab===t.id ? t.color : MUTED, cursor:"pointer", fontSize:12, fontFamily:"'Plus Jakarta Sans',sans-serif", fontWeight: tab===t.id ? 600 : 400, transition:"all 0.12s", textAlign:"left" }}>
                      <i className={`ti ${t.icon}`} style={{ fontSize:14, flexShrink:0, color: tab===t.id ? t.color : MUTED }} />
                      <span style={{ flex:1 }}>{t.label}</span>
                      {outs[t.id] && <span style={{ width:5, height:5, borderRadius:"50%", background:t.color, flexShrink:0 }} />}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Output + Chat split */}
          <div style={{ flex:1, display:"flex", overflow:"hidden", minHeight:0 }}>

            {/* Output area */}
            <div ref={outRef} style={{ flex:1, overflow:"auto", padding:"20px 24px", minHeight:0 }}>

              {error && (
                <div style={{ background:"#160808", border:"1px solid #7f1d1d", borderRadius:10, padding:"14px 18px", marginBottom:16, color:"#fca5a5", display:"flex", gap:12, alignItems:"flex-start" }}>
                  <i className="ti ti-alert-circle" style={{ fontSize:18, flexShrink:0, marginTop:1 }} />
                  <div><strong>Error: </strong>{error}<br /><span style={{ fontSize:12, color:"#f87171", marginTop:4, display:"block" }}>Check your code and try again.</span></div>
                </div>
              )}

              {!curOut && !loading && (
                <div style={{ display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", minHeight:320, gap:20, textAlign:"center" }}>
                  <div style={{ width:80, height:80, borderRadius:20, background:`${curTab?.color}18`, border:`1px solid ${curTab?.color}30`, display:"flex", alignItems:"center", justifyContent:"center" }}>
                    <i className={`ti ${curTab?.icon}`} style={{ fontSize:38, color:`${curTab?.color}80` }} />
                  </div>
                  <div>
                    <div style={{ fontSize:19, fontWeight:700, color:MUTED, marginBottom:8, fontFamily:"'Plus Jakarta Sans',sans-serif" }}>{curTab?.label}</div>
                    <div style={{ fontSize:13, color: isDark ? "#334155" : "#94a3b8", maxWidth:340, lineHeight:1.6 }}>
                      {tab==="explain"    && "Get a detailed line-by-line breakdown of every part of your code."}
                      {tab==="dryrun"     && "Watch your code execute step-by-step with variable state tracking."}
                      {tab==="bugs"       && "Detect bugs, risks, and code smells with fix suggestions."}
                      {tab==="algorithm"  && "Identify algorithms, complexity, and design patterns automatically."}
                      {tab==="pseudocode" && "Convert code to language-agnostic pseudocode and plain English."}
                      {tab==="viva"       && "Prepare for interviews and viva exams with 12 Q&As."}
                      {tab==="errors"     && "Translate cryptic compiler errors into human language."}
                      {tab==="paradigm"   && "Detect OOP, functional, procedural, and other paradigms."}
                      {tab==="deps"       && "Understand every import and library with alternatives."}
                      {tab==="iosim"      && "Simulate inputs and trace outputs step-by-step."}
                      {tab==="notes"      && "Generate structured study notes, cheatsheets, and practice Q&As."}
                      {tab==="github"     && "Explain project architecture, folder structure, tech stack, and workflow."}
                      {tab==="api"        && "Explain request flow, middleware, auth, validation, and error handling."}
                    </div>
                  </div>
                  <button onClick={analyze} disabled={!code.trim()} style={{ ...S.btn(true, curTab?.color, !code.trim()), padding:"10px 24px", fontSize:13 }}>
                    <i className="ti ti-wand" /> Run {curTab?.label}
                  </button>
                </div>
              )}

              {/* Loading skeleton */}
              {loading && !curOut && <OutputSkeleton color={curTab?.color || "#38bdf8"} />}

              {curOut && (
                <div style={{ maxWidth:860, margin:"0 auto" }}>
                  <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:18, paddingBottom:14, borderBottom:`1px solid ${BORDER}` }}>
                    <i className={`ti ${curTab?.icon}`} style={{ fontSize:18, color:curTab?.color }} />
                    <span style={{ fontSize:15, fontWeight:600, color:curTab?.color, fontFamily:"'Plus Jakarta Sans',sans-serif" }}>{curTab?.label}</span>
                    {/* Auto-fix button on bugs tab */}
                    {tab === "bugs" && curOut && (
                      <button onClick={autoFix} disabled={fixing} style={{ ...S.btn(true,"#f87171",fixing), padding:"5px 12px", fontSize:11, marginLeft:8 }}>
                        <i className={`ti ti-${fixing ? "loader-2" : "wand"}`} style={{ animation: fixing ? "spin 1s linear infinite" : "none" }} />
                        {fixing ? "Fixing…" : "Auto Fix Code"}
                      </button>
                    )}
                    <span style={{ fontSize:11, color:MUTED, marginLeft:"auto", background: isDark ? "#0d0d1a" : "#f8fafc", padding:"3px 10px", borderRadius:6, border:`1px solid ${BORDER}` }}>
                      {lang} · {level} · {style}
                    </span>
                  </div>
                  {renderMD(curOut, theme)}
                  {loading && <span style={{ display:"inline-block", width:8, height:15, background:curTab?.color, marginLeft:3, animation:"blink 1s step-start infinite", borderRadius:2, verticalAlign:"middle" }} />}
                </div>
              )}
            </div>

            {/* Chat panel */}
            {chatOpen && (
              <div style={{ width:320, borderLeft:`1px solid ${BORDER}`, display:"flex", flexDirection:"column", background:PANEL, flexShrink:0 }}>
                <div style={{ padding:"12px 14px", borderBottom:`1px solid ${BORDER}`, display:"flex", alignItems:"center", justifyContent:"space-between" }}>
                  <span style={{ fontSize:13, fontWeight:700, color:TEXT, fontFamily:"'Plus Jakarta Sans',sans-serif" }}>
                    <i className="ti ti-message-circle" style={{ marginRight:6, color:"#22d3ee" }} />
                    Chat with Code
                  </span>
                  <button onClick={() => setChatOpen(false)} style={{ background:"transparent", border:"none", color:MUTED, cursor:"pointer", fontSize:16 }}>
                    <i className="ti ti-x" />
                  </button>
                </div>
                <div style={{ flex:1, overflow:"auto", padding:"12px", display:"flex", flexDirection:"column", gap:10 }}>
                  {chatHistory.length === 0 && (
                    <div style={{ textAlign:"center", color:MUTED, fontSize:12, marginTop:20, lineHeight:1.6 }}>
                      Ask anything about your code.<br />
                      <span style={{ color: isDark ? "#334155" : "#94a3b8" }}>e.g. "Explain line 5" or "What if input is empty?"</span>
                    </div>
                  )}
                  {chatHistory.map((msg, i) => (
                    <div key={i} style={{ display:"flex", flexDirection:"column", alignItems: msg.role==="user" ? "flex-end" : "flex-start" }}>
                      <div style={{ maxWidth:"85%", padding:"8px 12px", borderRadius: msg.role==="user" ? "12px 12px 2px 12px" : "12px 12px 12px 2px", background: msg.role==="user" ? "linear-gradient(135deg,#7c3aed,#0ea5e9)" : (isDark ? "#0d0d1a" : "#f8fafc"), color: msg.role==="user" ? "white" : TEXT, fontSize:12, lineHeight:1.6, border: msg.role==="user" ? "none" : `1px solid ${BORDER}` }}>
                        {msg.role === "assistant" ? renderMD(msg.content, theme) : msg.content}
                      </div>
                    </div>
                  ))}
                  {chatLoading && (
                    <div style={{ display:"flex", gap:4, padding:"8px 12px" }}>
                      {[0,1,2].map(i => <div key={i} style={{ width:6, height:6, borderRadius:"50%", background:"#22d3ee", animation:`bounce 0.9s ease-in-out ${i*0.2}s infinite` }} />)}
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>
                <div style={{ padding:"10px 12px", borderTop:`1px solid ${BORDER}`, display:"flex", gap:8 }}>
                  <input
                    value={chatInput}
                    onChange={e => setChatInput(e.target.value)}
                    onKeyDown={e => e.key === "Enter" && !e.shiftKey && sendChat()}
                    placeholder="Ask about your code…"
                    style={{ flex:1, background: isDark ? "#0d0d1a" : "#f8fafc", border:`1px solid ${BORDER}`, color:TEXT, borderRadius:8, padding:"8px 10px", fontSize:12, outline:"none", fontFamily:"'Plus Jakarta Sans',sans-serif" }}
                  />
                  <button onClick={sendChat} disabled={!chatInput.trim() || chatLoading}
                    style={{ background:"linear-gradient(135deg,#7c3aed,#0ea5e9)", border:"none", borderRadius:8, padding:"8px 12px", cursor: !chatInput.trim() || chatLoading ? "not-allowed" : "pointer", color:"white", opacity: !chatInput.trim() ? 0.5 : 1 }}>
                    <i className="ti ti-send" style={{ fontSize:14 }} />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Bottom toolbar */}
          <div style={{ background:PANEL, borderTop:`1px solid ${BORDER}`, padding:"9px 16px", display:"flex", alignItems:"center", justifyContent:"space-between", gap:8, flexShrink:0, flexWrap:"wrap" }}>
            <div style={{ display:"flex", gap:6, alignItems:"center" }}>
              <button onClick={copy} disabled={!curOut} style={S.btn(false,"#64748b",!curOut)}>
                <i className={`ti ti-${copied ? "check" : "copy"}`} /> {copied ? "Copied!" : "Copy"}
              </button>
              {curOut && <span style={{ fontSize:11, color: isDark ? "#334155" : "#94a3b8", paddingLeft:4 }}>{curOut.length.toLocaleString()} chars</span>}
            </div>
            <div style={{ display:"flex", gap:6, alignItems:"center", flexWrap:"wrap" }}>
              <span style={{ fontSize:11, color:MUTED }}>Download as:</span>
              <button onClick={dlTXT}  disabled={!curOut} style={S.btn(false,"#94a3b8",!curOut)}><i className="ti ti-file-text" /> TXT</button>
              <button onClick={dlPDF}  disabled={!curOut} style={S.btn(false,"#f87171",!curOut)}><i className="ti ti-file-type-pdf" /> PDF</button>
              <button onClick={dlDOCX} disabled={!curOut} style={S.btn(false,"#60a5fa",!curOut)}><i className="ti ti-file-type-doc" /> DOCX</button>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        *, *::before, *::after { box-sizing: border-box; }
        html, body, #root { margin:0; padding:0; height:100%; width:100%; overflow:hidden; }
        @keyframes spin   { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }
        @keyframes bounce { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-7px)} }
        @keyframes blink  { 0%,100%{opacity:1} 50%{opacity:0} }
        @keyframes pulse  { 0%,100%{opacity:0.4} 50%{opacity:0.8} }
        textarea::placeholder { color:#2d3748 }
        select option { background:#0d0d1a; color:#e2e8f0 }
        ::-webkit-scrollbar { width:5px; height:5px }
        ::-webkit-scrollbar-track { background:transparent }
        ::-webkit-scrollbar-thumb { background:#1e1e3a; border-radius:3px }
        ::-webkit-scrollbar-thumb:hover { background:#2a2a4a }
        button:hover:not(:disabled) { filter:brightness(1.12) }
        h1,h2,h3,h4 { font-family:'Plus Jakarta Sans',sans-serif !important; }
        .cm-editor { height:100% !important; }
        .cm-scroller { overflow:auto !important; }
      `}</style>
    </div>
  );
}
