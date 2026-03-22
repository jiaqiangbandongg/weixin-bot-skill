import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { stderr, jsonOut, parseArgs } from "../helpers.js";

const SKILLS_SOURCE = path.resolve(import.meta.dirname, "../../skills");

type AgentTarget = {
  name: string;
  dir: string;
  exists: boolean;
};

function detectAgents(): AgentTarget[] {
  const home = os.homedir();
  const cwd = process.cwd();

  const targets: AgentTarget[] = [
    // Claude Code (project-level)
    {
      name: "Claude Code",
      dir: path.join(cwd, ".claude", "skills"),
      exists: fs.existsSync(path.join(cwd, ".claude")),
    },
    // Claude Code (global)
    {
      name: "Claude Code (global)",
      dir: path.join(home, ".claude", "skills"),
      exists: fs.existsSync(path.join(home, ".claude")),
    },
    // Gemini CLI
    {
      name: "Gemini CLI",
      dir: path.join(cwd, ".gemini", "skills"),
      exists: fs.existsSync(path.join(cwd, ".gemini")),
    },
    // Gemini CLI (global)
    {
      name: "Gemini CLI (global)",
      dir: path.join(home, ".gemini", "skills"),
      exists: fs.existsSync(path.join(home, ".gemini")),
    },
    // OpenClaw
    {
      name: "OpenClaw",
      dir: path.join(home, ".openclaw", "skills"),
      exists: fs.existsSync(path.join(home, ".openclaw")),
    },
    // Codex (OpenAI)
    {
      name: "Codex",
      dir: path.join(cwd, ".codex", "skills"),
      exists: fs.existsSync(path.join(cwd, ".codex")),
    },
    // GitHub Copilot
    {
      name: "GitHub Copilot",
      dir: path.join(cwd, ".github", "copilot", "skills"),
      exists: fs.existsSync(path.join(cwd, ".github")),
    },
    // Cursor
    {
      name: "Cursor",
      dir: path.join(cwd, ".cursor", "skills"),
      exists: fs.existsSync(path.join(cwd, ".cursor")),
    },
    // Windsurf
    {
      name: "Windsurf",
      dir: path.join(cwd, ".windsurf", "skills"),
      exists: fs.existsSync(path.join(cwd, ".windsurf")),
    },
    // Roo Code
    {
      name: "Roo Code",
      dir: path.join(cwd, ".roo", "skills"),
      exists: fs.existsSync(path.join(cwd, ".roo")),
    },
    // Cline
    {
      name: "Cline",
      dir: path.join(cwd, ".cline", "skills"),
      exists: fs.existsSync(path.join(cwd, ".cline")),
    },
    // Amp
    {
      name: "Amp",
      dir: path.join(cwd, ".amp", "skills"),
      exists: fs.existsSync(path.join(cwd, ".amp")),
    },
    // Continue.dev
    {
      name: "Continue",
      dir: path.join(cwd, ".continue", "skills"),
      exists: fs.existsSync(path.join(cwd, ".continue")),
    },
    // Amazon Q Developer
    {
      name: "Amazon Q",
      dir: path.join(cwd, ".amazonq", "skills"),
      exists: fs.existsSync(path.join(cwd, ".amazonq")),
    },
  ];

  return targets;
}

function copyDir(src: string, dest: string): void {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

export async function installCommand(argv: string[]): Promise<void> {
  const { flags } = parseArgs(argv);

  if (flags.skills !== true) {
    jsonOut({ ok: false, error: "Usage: weixin install --skills" });
    process.exit(1);
  }

  if (!fs.existsSync(SKILLS_SOURCE)) {
    jsonOut({ ok: false, error: `Skills source not found: ${SKILLS_SOURCE}` });
    process.exit(1);
  }

  const agents = detectAgents();
  const installed: string[] = [];

  for (const agent of agents) {
    if (agent.exists) {
      const dest = path.join(agent.dir, "weixin");
      stderr(`Installing skills to ${agent.name}: ${dest}`);
      copyDir(path.join(SKILLS_SOURCE, "weixin"), dest);
      installed.push(agent.name);
    }
  }

  if (installed.length === 0) {
    stderr("No agent environments detected. Skills source location:");
    stderr(`  ${SKILLS_SOURCE}/weixin/SKILL.md`);
    stderr("\nManually copy to your agent's skills directory.");
    jsonOut({ ok: true, installed: [], skillsPath: path.join(SKILLS_SOURCE, "weixin") });
  } else {
    jsonOut({ ok: true, installed });
  }
}
