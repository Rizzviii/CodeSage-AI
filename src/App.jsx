import { useState } from "react";
import LandingPage from "./LandingPage";
import CodeSageAI from "./CodeSageAI";

export default function App() {
  const [showTool, setShowTool] = useState(false);

  return (
    <div style={{ position:"relative", width:"100vw", height:"100vh", overflow:"hidden" }}>
      {/* Tool always mounted underneath */}
      <CodeSageAI />

      {/* Landing page slides up and away on enter */}
      {!showTool && (
        <LandingPage onEnter={() => setShowTool(true)} />
      )}
    </div>
  );
}
