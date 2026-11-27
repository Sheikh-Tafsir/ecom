#!/usr/bin/env node
/**
 * PreToolUse safety guard for the ecom workspace.
 * Reads Antigravity hook JSON on stdin and emits { decision, reason? } on stdout.
 */

const fs = require('fs');

const BLOCKED_MIGRATIONS = [
    /server\/src\/main\/resources\/db\/migration\/V[1-5]__[^/\s"']+\.sql/,
    /server_chat\/migrations\/V[1-3]__[^/\s"']+\.sql/,
];

const COMMAND_RULES = [
    {
        pattern: /\bgit\s+push\b[^\n]*(\s--force\b|\s-f\b|\s--force-with-lease\b)/i,
        reason: 'Force-pushing is blocked by repository safety hook.',
    },
    {
        pattern: /\bgit\s+push\b[^\n]*\b(master|main)\b/i,
        reason: 'Direct pushes to master/main require manual user action outside agent hooks.',
    },
    {
        pattern: /\bgit\s+reset\s+--hard\b/i,
        reason: 'git reset --hard discards uncommitted work and is blocked.',
    },
    {
        pattern: /\bgit\s+clean\b[^\n]*\s-[a-zA-Z]*f/i,
        reason: 'git clean -f deletes untracked files permanently and is blocked.',
    },
    {
        pattern: /\bdocker(?:\s+compose|-compose)\s+down\b[^\n]*(\s-v\b|\s--volumes\b)/i,
        reason: 'docker compose down -v wipes database and Redis volumes.',
    },
];

const DESTRUCTIVE_SHELL_RE = /\b(rm|mv|truncate|sed\s+-i|tee)\b|>/;

function evaluateToolCall(payload) {
    const toolName = payload?.toolCall?.name || '';
    const args = payload?.toolCall?.args || {};

    if (toolName === 'run_command') {
        const cmd = String(args.CommandLine || '');
        for (const rule of COMMAND_RULES) {
            if (rule.pattern.test(cmd)) {
                return { decision: 'deny', reason: rule.reason };
            }
        }
        if (DESTRUCTIVE_SHELL_RE.test(cmd) && BLOCKED_MIGRATIONS.some((re) => re.test(cmd))) {
            return {
                decision: 'deny',
                reason: 'Applied migrations are immutable; add a new migration file instead.',
            };
        }
        return { decision: 'allow' };
    }

    if (toolName === 'edit_file' || toolName === 'write_file') {
        const targetPath = String(args.Path || '').replace(/\\/g, '/');
        if (BLOCKED_MIGRATIONS.some((re) => re.test(targetPath))) {
            return {
                decision: 'deny',
                reason: `Applied migration ${targetPath} is immutable; create a new versioned migration instead.`,
            };
        }
        return { decision: 'allow' };
    }

    return { decision: 'allow' };
}

if (require.main === module) {
    let raw = '';
    try {
        raw = fs.readFileSync(0, 'utf8');
        const payload = raw ? JSON.parse(raw) : {};
        process.stdout.write(JSON.stringify(evaluateToolCall(payload)) + '\n');
    } catch {
        process.stdout.write(JSON.stringify({ decision: 'allow' }) + '\n');
    }
}

module.exports = { evaluateToolCall };
