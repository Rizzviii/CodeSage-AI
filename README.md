# 🧠 CodeSage AI

> **Advanced AI-Powered Code Intelligence System**  
> Understand, debug, and learn from any code — instantly.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Vercel-black?style=for-the-badge&logo=vercel)](https://codesage-ai.vercel.app)
[![GitHub](https://img.shields.io/badge/GitHub-Rizzviii-181717?style=for-the-badge&logo=github)](https://github.com/Rizzviii/CodeSage-AI)
[![License](https://img.shields.io/badge/License-MIT-blue?style=for-the-badge)](LICENSE)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-5-646CFF?style=for-the-badge&logo=vite)](https://vitejs.dev)

---

## 📸 Screenshots

| Landing Page | Main Tool |
<img width="1918" height="984" alt="image" src="https://github.com/user-attachments/assets/9568c11d-77b9-49de-a923-b856b05c3fa8" />

| Dark Mode | Light Mode |
<img width="1918" height="989" alt="image" src="https://github.com/user-attachments/assets/b12e93db-0961-4e79-ab14-e098946b2577" />

<img width="1915" height="993" alt="image" src="https://github.com/user-attachments/assets/6d24c6ca-7bce-48f3-9460-f8ca3a9f32bb" />

## ✨ Features

### 🔍 13 Analysis Modes
| Mode | Description |
|---|---|
| 📋 Line-by-Line | Explains every line in plain language |
| ▶️ Dry Run | Step-by-step execution trace with variable states |
| 🐛 Bug Detect | Finds every bug, risk, and code smell |
| ⚙️ Algorithm | Detects algorithms with Big-O complexity analysis |
| 📄 Pseudocode | Converts code to plain English flowcharts |
| 🎓 Viva Prep | Generates 12 exam Q&As at Easy / Medium / Hard |
| ⚠️ Errors | Translates cryptic compiler errors to human language |
| 🧩 Paradigm | Detects OOP, Functional, Procedural & more |
| 📦 Dependencies | Explains every import with alternatives |
| 💻 I/O Simulator | Simulates inputs and traces outputs live |
| 📝 Generate Notes | Creates exam-ready study notes and cheatsheets |
| 🐙 Repo Explain | Explains full project architecture from ZIP/code |
| 🔌 API Explainer | Explains request flow, auth, middleware, and more |

### 🛠️ Additional Features
- **Syntax Highlighting** — CodeMirror editor with language-aware highlighting
- **Multiple File Tabs** — Open and switch between multiple files
- **Chat with Code** — Ask follow-up questions about your code
- **Auto-Fix** — One-click bug fixing on the Bug Detect tab
- **Analysis History** — All analyses saved to localStorage
- **Dark / Light Theme** — Full theme toggle
- **Onboarding Tour** — 3-step walkthrough for new users
- **Premium Downloads** — Export as beautifully formatted PDF, DOCX, or TXT
- **23 Languages** — Python, JS, TS, Java, C, C++, Go, Rust, and more
- **AI Model Fallback** — 10 free models tried automatically if one fails

---

## 🚀 Getting Started

### Prerequisites
- [Node.js](https://nodejs.org) v18 or higher
- An [OpenRouter](https://openrouter.ai) API key (free)

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/Rizzviii/CodeSage-AI.git
cd CodeSage-AI

# 2. Install dependencies
npm install

# 3. Create your environment file
cp .env.example .env

# 4. Add your OpenRouter API key to .env
# VITE_OPENROUTER_KEY=your_key_here

# 5. Start the development server
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

---

## 🔑 Environment Variables

Create a `.env` file in the root directory:

```env
VITE_OPENROUTER_KEY=your_openrouter_api_key_here
```

Get your free API key at [openrouter.ai/keys](https://openrouter.ai/keys).

> ⚠️ **Never commit your `.env` file.** It is already listed in `.gitignore`.

---

## 🏗️ Project Structure

```
CodeSage-AI/
├── public/
│   └── favicon.svg
├── src/
│   ├── App.jsx              # Root component — landing page + tool routing
│   ├── CodeSageAI.jsx       # Main tool component (editor, analysis, chat)
│   ├── LandingPage.jsx      # Premium animated landing page
│   └── main.jsx             # React entry point
├── screenshots/             # Add your screenshots here
├── .env.example             # Environment variable template
├── .gitignore
├── index.html
├── package.json
├── README.md
└── vite.config.js
```

---

## 🤖 AI Models Used

CodeSage AI uses [OpenRouter](https://openrouter.ai) to access multiple free AI models with automatic fallback:

1. `openai/gpt-oss-120b:free`
2. `openai/gpt-oss-20b:free`
3. `nvidia/nemotron-3-super-120b-a12b:free`
4. `google/gemma-4-31b-it:free`
5. `meta-llama/llama-3.3-70b-instruct:free`
6. `deepseek/deepseek-v4-flash:free`
7. _(+ 4 more fallbacks)_

If one model is rate-limited, the next is tried automatically.

---

## 🚢 Deployment

### Deploy to Vercel (Recommended)

1. Push your code to GitHub
2. Go to [vercel.com](https://vercel.com) and import your repo
3. Add environment variable: `VITE_OPENROUTER_KEY` = your key
4. Click **Deploy**

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/Rizzviii/CodeSage-AI)

### Build for Production

```bash
npm run build
# Output is in the /dist folder
```

---

## 🧰 Tech Stack

| Technology | Purpose |
|---|---|
| [React 18](https://react.dev) | UI framework |
| [Vite 5](https://vitejs.dev) | Build tool & dev server |
| [CodeMirror 6](https://codemirror.net) | Syntax-highlighted code editor |
| [OpenRouter API](https://openrouter.ai) | AI model access |
| [jsPDF](https://github.com/parallax/jsPDF) | PDF generation |
| [Tabler Icons](https://tabler.io/icons) | Icon set |
| [Plus Jakarta Sans](https://fonts.google.com/specimen/Plus+Jakarta+Sans) | Typography |

---

## 📄 License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.

---

## 👤 Author

**Baqar Rizvi**  
[![GitHub](https://img.shields.io/badge/GitHub-Rizzviii-181717?style=flat&logo=github)](https://github.com/Rizzviii)

---

## 🙏 Acknowledgements

- [OpenRouter](https://openrouter.ai) for free AI model access
- [CodeMirror](https://codemirror.net) for the editor
- [Tabler Icons](https://tabler.io/icons) for the icon set
- All the open-source AI models powering the analysis

---

<div align="center">
  <strong>Built with ❤️ by Baqar Rizvi</strong><br>
  <sub>If you find this useful, please ⭐ star the repo!</sub>
</div>
